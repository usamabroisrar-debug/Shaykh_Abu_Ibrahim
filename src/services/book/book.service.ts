import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isDatabaseConfigured, shouldUseDatabaseReads } from "@/lib/server";
import {
  matchPredefinedBookCategory,
  normalizeBookCategory,
  normalizeBookCategoryWhitespace,
  type Book,
} from "@/data/books";
import { normalizeSlug } from "@/utils/slug";

async function resolveCanonicalBookCategory(value?: string | null): Promise<string> {
  const cleaned = normalizeBookCategoryWhitespace(value);
  if (!cleaned) return "Quran";

  const predefined = matchPredefinedBookCategory(cleaned);
  if (predefined) return predefined;

  try {
    const existing = await prisma.libraryBook.findFirst({
      where: {
        category: { equals: cleaned, mode: "insensitive" },
      },
      select: { category: true },
    });
    if (existing?.category) {
      return normalizeBookCategoryWhitespace(existing.category) || cleaned;
    }
  } catch {
    // Fall back to cleaned value if lookup fails.
  }

  return cleaned;
}

type BookLocaleContent = {
  title?: Partial<Record<"en" | "ur" | "ar", string>>;
  summary?: Partial<Record<"en" | "ur" | "ar", string>>;
  featuredNote?: Partial<Record<"en" | "ur" | "ar", string>>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeLocaleContent(value: unknown): BookLocaleContent {
  return isRecord(value) ? (value as BookLocaleContent) : {};
}

function resolveLocaleBucket(
  value: Partial<Record<"en" | "ur" | "ar", string>> | undefined,
  fallback: string | null | undefined
) {
  const bucket = {
    en: value?.en?.trim() || fallback?.trim() || "",
    ur: value?.ur?.trim() || "",
    ar: value?.ar?.trim() || "",
  };

  return bucket.en || bucket.ur || bucket.ar ? bucket : fallback?.trim() || "";
}

async function buildUniqueBookSlug(baseValue: string, existingId?: string) {
  const baseSlug = normalizeSlug(baseValue) || "book";
  let candidate = baseSlug;
  let suffix = 2;

  while (true) {
    const existing = await prisma.libraryBook.findUnique({
      where: {
        slug: candidate,
      },
      select: {
        id: true,
      },
    });

    if (!existing || existing.id === existingId) {
      return candidate;
    }

    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
}

function mapDatabaseBook(book: {
  id: string;
  title: string;
  slug: string;
  author?: string | null;
  language?: string | null;
  category: string;
  format: string;
  pages: number;
  summary: string;
  featuredNote: string | null;
  fileUrl?: string | null;
  coverUrl?: string | null;
  localeContent: unknown;
}): Book {
  const localeContent = normalizeLocaleContent(book.localeContent);
  const title = resolveLocaleBucket(localeContent.title, book.title);
  const summary = resolveLocaleBucket(localeContent.summary, book.summary);
  const featuredNote = resolveLocaleBucket(localeContent.featuredNote, book.featuredNote);

  return {
    id: book.id,
    title: title || book.title,
    slug: book.slug,
    author: book.author || null,
    language: book.language || null,
    category: normalizeBookCategory(book.category),
    format: book.format,
    pages: book.pages,
    summary: summary || book.summary,
    featuredNote:
      featuredNote || "Useful companion for guided academy study.",
    fileUrl: book.fileUrl || null,
    coverUrl: book.coverUrl || null,
  };
}

const getCachedPublishedBooks = unstable_cache(
  async () => {
    try {
      return await prisma.libraryBook.findMany({
        where: {
          status: "PUBLISHED",
        },
        orderBy: {
          updatedAt: "desc",
        },
      });
    } catch {
      return [];
    }
  },
  ["public-books-list"],
  { revalidate: 300, tags: ["public-books"] }
);

async function getDatabasePublishedBooks() {
  if (!isDatabaseConfigured()) {
    return [];
  }

  return getCachedPublishedBooks();
}

export async function getPublicBooks(limit?: number) {
  const databaseBooks = await getDatabasePublishedBooks();
  const merged = databaseBooks.map(mapDatabaseBook);

  return typeof limit === "number" ? merged.slice(0, limit) : merged;
}

export async function getPublicBooksFiltered(options?: {
  category?: string;
  query?: string;
  language?: string;
}) {
  if (!shouldUseDatabaseReads()) {
    return [] as Book[];
  }

  const category = options?.category?.trim();
  const language = options?.language?.trim();
  const query = options?.query?.trim();

  if (
    (!category || category.toLowerCase() === "all") &&
    (!language || language.toLowerCase() === "all") &&
    !query
  ) {
    return getPublicBooks();
  }

  const where: Record<string, unknown> = { status: "PUBLISHED" };

  if (category && category.toLowerCase() !== "all") {
    where.category = { equals: normalizeBookCategory(category), mode: "insensitive" };
  }
  if (language && language.toLowerCase() !== "all") {
    where.language = { contains: language, mode: "insensitive" };
  }
  if (query) {
    where.OR = [
      { title: { contains: query, mode: "insensitive" } },
      { author: { contains: query, mode: "insensitive" } },
      { summary: { contains: query, mode: "insensitive" } },
      { category: { contains: query, mode: "insensitive" } },
    ];
  }

  try {
    const rows = await prisma.libraryBook.findMany({
      where,
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(mapDatabaseBook);
  } catch {
    return [];
  }
}

export async function getPublicBookBySlug(slug: string) {
  if (shouldUseDatabaseReads()) {
    const cachedBooks = await getPublicBooks();
    const cachedMatch = cachedBooks.find((item) => item.slug === slug);
    if (cachedMatch) {
      return cachedMatch;
    }

    try {
      const databaseBook = await prisma.libraryBook.findFirst({
        where: {
          slug,
          status: "PUBLISHED",
        },
      });

      if (databaseBook) {
        return mapDatabaseBook(databaseBook);
      }
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export async function getAdminBooks() {
  if (!shouldUseDatabaseReads()) {
    return [];
  }

  try {
    return await prisma.libraryBook.findMany({
      orderBy: {
        updatedAt: "desc",
      },
    });
  } catch {
    return [];
  }
}

export async function createAdminBook(input: {
  title: string;
  slug?: string;
  author?: string;
  language?: string;
  category: string;
  format: string;
  pages: number;
  summary: string;
  featuredNote?: string;
  fileUrl?: string;
  coverUrl?: string;
  localeContent?: BookLocaleContent;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}) {
  const title = input.title.trim();
  const slug = await buildUniqueBookSlug(input.slug?.trim() || title);
  const category = await resolveCanonicalBookCategory(input.category);

  return prisma.libraryBook.create({
    data: {
      title,
      slug,
      author: input.author?.trim() || null,
      language: input.language?.trim() || null,
      category,
      format: input.format.trim(),
      pages: Math.max(1, input.pages || 1),
      summary: input.summary.trim(),
      featuredNote: input.featuredNote?.trim() || null,
      fileUrl: input.fileUrl?.trim() || null,
      coverUrl: input.coverUrl?.trim() || null,
      localeContent: input.localeContent,
      status: input.status,
    },
  });
}

export async function updateAdminBook(input: {
  id: string;
  title: string;
  slug?: string;
  author?: string;
  language?: string;
  category: string;
  format: string;
  pages: number;
  summary: string;
  featuredNote?: string;
  fileUrl?: string;
  coverUrl?: string;
  localeContent?: BookLocaleContent;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}) {
  const title = input.title.trim();
  const slug = await buildUniqueBookSlug(input.slug?.trim() || title, input.id);
  const category = await resolveCanonicalBookCategory(input.category);

  return prisma.libraryBook.update({
    where: {
      id: input.id,
    },
    data: {
      title,
      slug,
      author: input.author?.trim() || null,
      language: input.language?.trim() || null,
      category,
      format: input.format.trim(),
      pages: Math.max(1, input.pages || 1),
      summary: input.summary.trim(),
      featuredNote: input.featuredNote?.trim() || null,
      fileUrl: input.fileUrl?.trim() || null,
      coverUrl: input.coverUrl?.trim() || null,
      localeContent: input.localeContent,
      status: input.status,
    },
  });
}

export async function seedAdminBooks() {
  const count = await prisma.libraryBook.count();

  if (count > 0) {
    return;
  }

  const academyBooks = [
    {
      title: "Foundations of Daily Adhkar",
      slug: "foundations-of-daily-adhkar",
      category: "Character",
      format: "PDF Guide",
      pages: 42,
      summary:
        "A concise student companion for morning and evening adhkar with transliteration cues and short reflections.",
      featuredNote: "Ideal for new students and families.",
      localeContent: {
        title: {
          en: "Foundations of Daily Adhkar",
          ur: "روزانہ اذکار کی بنیادیں",
          ar: "أسس أذكار اليوم والليلة",
        },
        summary: {
          en: "A concise student companion for morning and evening adhkar with transliteration cues and short reflections.",
          ur: "صبح و شام کے اذکار کے لیے مختصر رہنما جس میں تلفظی اشارے اور مختصر نصیحتیں شامل ہیں۔",
          ar: "رفيق مختصر للطلاب في أذكار الصباح والمساء مع إرشادات نطق وتأملات قصيرة.",
        },
        featuredNote: {
          en: "Ideal for new students and families.",
          ur: "نئے طلبہ اور خاندانوں کے لیے بہترین۔",
          ar: "مناسب للطلاب الجدد والعائلات.",
        },
      },
      status: "PUBLISHED" as const,
    },
    {
      title: "Tajweed Essentials Workbook",
      slug: "tajweed-essentials-workbook",
      category: "Quran",
      format: "Practice Workbook",
      pages: 64,
      summary:
        "Practice sheets covering makharij, madd, qalqalah, and common live-recitation errors.",
      featuredNote: "Pairs well with weekly Tajweed review.",
      localeContent: {
        title: {
          en: "Tajweed Essentials Workbook",
          ur: "تجوید ضروریات ورک بک",
          ar: "كراسة أساسيات التجويد",
        },
        summary: {
          en: "Practice sheets covering makharij, madd, qalqalah, and common live-recitation errors.",
          ur: "مخارج، مد، قلقلہ، اور عام قرأت غلطیوں پر مبنی مشقی صفحات۔",
          ar: "أوراق تدريبية تغطي المخارج والمدود والقلقلة وأخطاء التلاوة الشائعة.",
        },
        featuredNote: {
          en: "Pairs well with weekly Tajweed review.",
          ur: "ہفتہ وار تجوید ریویو کے ساتھ بہترین رہتا ہے۔",
          ar: "مناسب مع مراجعة التجويد الأسبوعية.",
        },
      },
      status: "PUBLISHED" as const,
    },
  ];

  for (const book of academyBooks) {
    await createAdminBook(book);
  }
}
export async function deleteAdminBook(id: string) {
  return prisma.libraryBook.delete({
    where: {
      id,
    },
  });
}

