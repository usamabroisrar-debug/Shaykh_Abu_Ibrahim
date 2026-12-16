import { prisma } from "@/lib/prisma";
import { shouldUseDatabaseReads } from "@/lib/server";
import {
  PERMANENT_BLOG_CATEGORIES,
  type BlogCategory,
  type BlogPost,
} from "@/data/blogs";
import type { LocalizedTextValue } from "@/lib/content-localization";
import { normalizeSlug } from "@/utils/slug";

export type PublicBlogPost = BlogPost & { content: LocalizedTextValue };
export const permanentBlogCategories = PERMANENT_BLOG_CATEGORIES;

const legacyBlogCategories: BlogCategory[] = [
  "Quran",
  "Tajweed",
  "Parenting",
  "Spirituality",
  "Study Habits",
];

const allBlogCategories: BlogCategory[] = [
  ...PERMANENT_BLOG_CATEGORIES.map((item) => item.value),
  ...legacyBlogCategories,
];

function estimateReadingTime(text: string) {
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(wordCount / 180));
  return `${minutes} min read`;
}

function normalizeCategory(category?: string | null): BlogCategory {
  const normalized = (category || "").toLowerCase().trim();
  const permanentMatch = PERMANENT_BLOG_CATEGORIES.find(
    (item) =>
      item.value.toLowerCase() === normalized ||
      item.slug.toLowerCase() === normalized
  );
  if (permanentMatch) {
    return permanentMatch.value;
  }

  const match = allBlogCategories.find(
    (item) => item.toLowerCase() === normalized
  );

  return match ?? "Islamic Reformative & Educational Articles";
}

export type BlogLocaleContent = {
  title?: Partial<Record<"en" | "ur" | "ar", string>>;
  excerpt?: Partial<Record<"en" | "ur" | "ar", string>>;
  content?: Partial<Record<"en" | "ur" | "ar", string>>;
  seoTitle?: Partial<Record<"en" | "ur" | "ar", string>>;
  seoDescription?: Partial<Record<"en" | "ur" | "ar", string>>;
  featuredImage?: string;
  scheduledFor?: string;
  primaryLanguage?: "en" | "ur" | "ar";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeLocaleContent(value: unknown): BlogLocaleContent {
  return isRecord(value) ? (value as BlogLocaleContent) : {};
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

function isScheduledInFuture(scheduledFor?: string) {
  if (!scheduledFor?.trim()) {
    return false;
  }

  const parsed = new Date(scheduledFor);
  return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now();
}

function mapDbBlog(post: {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  localeContent: unknown;
  createdAt: Date;
  author: { name: string | null } | null;
  category: { name: string } | null;
}): PublicBlogPost {
  const localeContent = normalizeLocaleContent(post.localeContent);
  const title = resolveLocaleBucket(localeContent.title, post.title);
  const excerpt = resolveLocaleBucket(localeContent.excerpt, post.excerpt);
  const content = resolveLocaleBucket(localeContent.content, post.content);
  const seoTitle = resolveLocaleBucket(localeContent.seoTitle, undefined);
  const seoDescription = resolveLocaleBucket(
    localeContent.seoDescription,
    undefined
  );
  const readingText =
    (typeof content === "string" ? content : content.en || content.ur || content.ar) ||
    (typeof excerpt === "string" ? excerpt : excerpt.en || excerpt.ur || excerpt.ar) ||
    (typeof title === "string" ? title : title.en || title.ur || title.ar);
  const category = normalizeCategory(post.category?.name);
  const featuredImage =
    typeof localeContent.featuredImage === "string" &&
    localeContent.featuredImage.trim()
      ? localeContent.featuredImage.trim()
      : undefined;
  const scheduledFor =
    typeof localeContent.scheduledFor === "string" &&
    localeContent.scheduledFor.trim()
      ? localeContent.scheduledFor.trim()
      : undefined;
  const primaryLanguage =
    localeContent.primaryLanguage === "ur" ||
    localeContent.primaryLanguage === "ar" ||
    localeContent.primaryLanguage === "en"
      ? localeContent.primaryLanguage
      : undefined;

  return {
    id: post.id,
    title: title || post.title,
    slug: post.slug,
    excerpt:
      excerpt ||
      `${post.title} for students, parents, and learners building a stronger Islamic study routine.`,
    category,
    categorySlug: normalizeSlug(category),
    author: post.author?.name?.trim() || "Shaykh Abu Ibrahim",
    publishedAt: post.createdAt.toISOString().slice(0, 10),
    readingTime: estimateReadingTime(readingText),
    tags: [category, "Islamic Learning"],
    content: content || excerpt || title || post.title,
    featuredImage,
    seoTitle: seoTitle || undefined,
    seoDescription: seoDescription || undefined,
    scheduledFor,
    primaryLanguage,
  };
}

async function getDatabasePublishedBlogs() {
  if (!shouldUseDatabaseReads()) {
    return [];
  }

  try {
    return await prisma.blog.findMany({
      where: {
        status: "PUBLISHED",
      },
      include: {
        author: {
          select: {
            name: true,
          },
        },
        category: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  } catch {
    return [];
  }
}

export async function getPublishedBlogs(limit?: number) {
  const databaseBlogs = await getDatabasePublishedBlogs();
  const merged = databaseBlogs
    .map(mapDbBlog)
    .filter((post) => !isScheduledInFuture(post.scheduledFor))
    .sort((left, right) => right.publishedAt.localeCompare(left.publishedAt));

  return typeof limit === "number" ? merged.slice(0, limit) : merged;
}

export async function getPublishedBlogBySlug(slug: string) {
  if (shouldUseDatabaseReads()) {
    try {
      const databaseBlog = await prisma.blog.findFirst({
        where: {
          slug,
          status: "PUBLISHED",
        },
        include: {
          author: {
            select: {
              name: true,
            },
          },
          category: {
            select: {
              name: true,
            },
          },
        },
      });

      if (databaseBlog) {
        const mapped = mapDbBlog(databaseBlog);
        return isScheduledInFuture(mapped.scheduledFor) ? undefined : mapped;
      }
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export async function getRelatedBlogs(post: PublicBlogPost, limit = 3) {
  const all = await getPublishedBlogs();
  const others = all.filter((item) => item.id !== post.id);
  const sameCategory = others.filter((item) => item.category === post.category);
  const rest = others.filter((item) => item.category !== post.category);
  return [...sameCategory, ...rest].slice(0, limit);
}

export async function getAdminBlogs() {
  if (!shouldUseDatabaseReads()) {
    return [];
  }

  try {
    return await prisma.blog.findMany({
      include: {
        author: {
          select: {
            name: true,
            email: true,
          },
        },
        category: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  } catch {
    return [];
  }
}

async function ensureUniqueBlogSlug(rawSlug: string, excludeId?: string) {
  const base = normalizeSlug(rawSlug) || `article-${Date.now().toString(36)}`;
  let candidate = base;
  let counter = 2;

  while (counter <= 50) {
    const existing = await prisma.blog.findFirst({
      where: {
        slug: candidate,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }

    candidate = `${base}-${counter}`;
    counter += 1;
  }

  return `${base}-${Date.now().toString(36)}`;
}

export async function createAdminBlog(input: {
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  localeContent?: BlogLocaleContent;
  categoryName: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  authorId: string;
}) {
  const title = input.title.trim();
  const slug = await ensureUniqueBlogSlug(input.slug?.trim() || title);
  const categoryName =
    input.categoryName.trim() || "Islamic Reformative & Educational Articles";

  return prisma.blog.create({
    data: {
      title,
      slug,
      excerpt: input.excerpt.trim(),
      content: input.content.trim(),
      localeContent: input.localeContent,
      status: input.status,
      author: {
        connect: {
          id: input.authorId,
        },
      },
      category: {
        connectOrCreate: {
          where: {
            slug: normalizeSlug(categoryName),
          },
          create: {
            name: categoryName,
            slug: normalizeSlug(categoryName),
          },
        },
      },
    },
  });
}

export async function updateAdminBlog(input: {
  id: string;
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  localeContent?: BlogLocaleContent;
  categoryName: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}) {
  const title = input.title.trim();
  const slug = await ensureUniqueBlogSlug(
    input.slug?.trim() || title,
    input.id
  );
  const categoryName =
    input.categoryName.trim() || "Islamic Reformative & Educational Articles";

  return prisma.blog.update({
    where: {
      id: input.id,
    },
    data: {
      title,
      slug,
      excerpt: input.excerpt.trim(),
      content: input.content.trim(),
      localeContent: input.localeContent,
      status: input.status,
      category: {
        connectOrCreate: {
          where: {
            slug: normalizeSlug(categoryName),
          },
          create: {
            name: categoryName,
            slug: normalizeSlug(categoryName),
          },
        },
      },
    },
  });
}

export async function seedAdminBlogs(authorId: string) {
  const count = await prisma.blog.count();

  if (count > 0) {
    return;
  }

  const academyBlogs = [
    {
      title: "How to Build a Consistent Quran Routine at Home",
      slug: "consistent-quran-routine-at-home",
      excerpt:
        "A practical framework for families and solo learners to create a calm, repeatable Quran study rhythm.",
      content:
        "Start with a realistic weekly schedule, choose a fixed revision slot, and keep communication open with the teacher.",
      localeContent: {
        title: {
          en: "How to Build a Consistent Quran Routine at Home",
          ur: "گھر میں مستقل قرآن روٹین کیسے بنائیں",
          ar: "كيف تبني روتينًا ثابتًا لتعلم القرآن في المنزل",
        },
        excerpt: {
          en: "A practical framework for families and solo learners to create a calm, repeatable Quran study rhythm.",
          ur: "خاندانوں اور انفرادی طلبہ کے لیے ایک عملی طریقہ جو پرسکون اور مستقل قرآن مطالعہ روٹین بناتا ہے۔",
          ar: "إطار عملي للعائلات والمتعلمين الأفراد لبناء روتين هادئ ومتكرر لدراسة القرآن.",
        },
        content: {
          en: "Start with a realistic weekly schedule, choose a fixed revision slot, and keep communication open with the teacher.",
          ur: "حقیقی ہفتہ وار شیڈول بنائیں، دہرائی کے لیے مقرر وقت رکھیں، اور استاد کے ساتھ رابطہ واضح رکھیں۔",
          ar: "ابدأ بجدول أسبوعي واقعي، وحدد وقتًا ثابتًا للمراجعة، واجعل التواصل مع المعلم واضحًا.",
        },
      },
      categoryName: "Quran",
      status: "PUBLISHED" as const,
      authorId,
    },
    {
      title: "Three Tajweed Mistakes New Learners Can Fix Quickly",
      slug: "tajweed-mistakes-new-learners-can-fix",
      excerpt:
        "Common pronunciation issues can be corrected quickly when listening, repetition, and teacher feedback work together.",
      content:
        "Focus on makharij, madd length, and heavy-light letter distinction during the first stage of Tajweed correction.",
      localeContent: {
        title: {
          en: "Three Tajweed Mistakes New Learners Can Fix Quickly",
          ur: "نئے طلبہ تجوید کی تین غلطیاں جلد کیسے درست کر سکتے ہیں",
          ar: "ثلاثة أخطاء في التجويد يمكن للمبتدئين تصحيحها بسرعة",
        },
        excerpt: {
          en: "Common pronunciation issues can be corrected quickly when listening, repetition, and teacher feedback work together.",
          ur: "درست سماعت، بار بار مشق، اور استاد کی رہنمائی سے عام تجویدی غلطیاں جلد درست ہو سکتی ہیں۔",
          ar: "يمكن تصحيح مشكلات النطق الشائعة بسرعة عند الجمع بين الاستماع والتكرار وتوجيه المعلم.",
        },
        content: {
          en: "Focus on makharij, madd length, and heavy-light letter distinction during the first stage of Tajweed correction.",
          ur: "تجوید کی ابتدائی اصلاح میں مخارج، مد کی مقدار، اور حروف کی تفخیم و ترقیق پر توجہ دیں۔",
          ar: "ركز على المخارج ومقادير المد والتمييز بين الحروف المفخمة والمرققة في البداية.",
        },
      },
      categoryName: "Tajweed",
      status: "PUBLISHED" as const,
      authorId,
    },
    {
      title: "What Parents Should Expect From an Online Hifz Program",
      slug: "what-parents-should-expect-from-online-hifz",
      excerpt:
        "Parents should look for a structured sabaq plan, revision system, and transparent progress reporting.",
      content:
        "A serious Hifz journey depends on revision accountability, teacher consistency, and realistic memorization pacing.",
      localeContent: {
        title: {
          en: "What Parents Should Expect From an Online Hifz Program",
          ur: "آن لائن حفظ پروگرام سے والدین کیا توقع رکھیں",
          ar: "ما الذي ينبغي أن يتوقعه الوالدان من برنامج حفظ عبر الإنترنت",
        },
        excerpt: {
          en: "Parents should look for a structured sabaq plan, revision system, and transparent progress reporting.",
          ur: "والدین کو منظم سبق پلان، مضبوط دہرائی نظام، اور واضح پیش رفت رپورٹنگ دیکھنی چاہیے۔",
          ar: "ينبغي للوالدين البحث عن خطة درس منظمة ونظام مراجعة وتقارير تقدم واضحة.",
        },
        content: {
          en: "A serious Hifz journey depends on revision accountability, teacher consistency, and realistic memorization pacing.",
          ur: "کامیاب حفظ سفر کے لیے دہرائی کی پابندی، استاد کی مستقل مزاجی، اور حفظ کی مناسب رفتار ضروری ہے۔",
          ar: "تعتمد رحلة الحفظ الجادة على متابعة المراجعة وثبات المعلم وسرعة حفظ واقعية.",
        },
      },
      categoryName: "Parenting",
      status: "PUBLISHED" as const,
      authorId,
    },
  ];

  for (const blog of academyBlogs) {
    await createAdminBlog(blog);
  }
}
export async function deleteAdminBlog(id: string) {
  return prisma.blog.delete({
    where: {
      id,
    },
  });
}

