import type { LocalizedTextValue } from "@/lib/content-localization";

export const PREDEFINED_BOOK_CATEGORIES = [
  "Quran",
  "Fiqh",
  "Aqidah",
  "Character",
] as const;

export const PUBLIC_BOOK_CATEGORY_ORDER = [
  "Quran",
  "Aqidah",
  "Fiqh",
  "Character",
] as const;

export const CUSTOM_BOOK_CATEGORY_VALUE = "__custom__";
export const BOOK_CATEGORY_MIN_LENGTH = 2;
export const BOOK_CATEGORY_MAX_LENGTH = 60;

export type BookCategory = (typeof PREDEFINED_BOOK_CATEGORIES)[number] | (string & {});

export function normalizeBookCategoryWhitespace(value?: string | null): string {
  return (value || "").replace(/\s+/g, " ").trim();
}

export function matchPredefinedBookCategory(value?: string | null): string | null {
  const cleaned = normalizeBookCategoryWhitespace(value);
  if (!cleaned) return null;
  const match = PREDEFINED_BOOK_CATEGORIES.find(
    (category) => category.toLowerCase() === cleaned.toLowerCase()
  );
  return match ?? null;
}

export function normalizeBookCategory(value?: string | null): BookCategory {
  const cleaned = normalizeBookCategoryWhitespace(value);
  if (!cleaned) return "Quran";
  return matchPredefinedBookCategory(cleaned) ?? cleaned;
}

export function validateBookCategoryInput(value?: string | null):
  | { ok: true; value: string }
  | { ok: false; message: string } {
  const cleaned = normalizeBookCategoryWhitespace(value);
  if (!cleaned) {
    return { ok: false, message: "Please enter a category name." };
  }
  if (cleaned.length < BOOK_CATEGORY_MIN_LENGTH) {
    return {
      ok: false,
      message: `Category must be at least ${BOOK_CATEGORY_MIN_LENGTH} characters.`,
    };
  }
  if (cleaned.length > BOOK_CATEGORY_MAX_LENGTH) {
    return {
      ok: false,
      message: `Category must be ${BOOK_CATEGORY_MAX_LENGTH} characters or fewer.`,
    };
  }
  if (/[\u0000-\u001F\u007F<>]/.test(cleaned)) {
    return {
      ok: false,
      message: "Category contains invalid characters.",
    };
  }
  const lower = cleaned.toLowerCase();
  if (lower === "all" || lower === "custom" || lower === CUSTOM_BOOK_CATEGORY_VALUE) {
    return {
      ok: false,
      message: "Please enter a descriptive category name.",
    };
  }
  const predefined = matchPredefinedBookCategory(cleaned);
  return { ok: true, value: predefined ?? cleaned };
}

export function mergeBookCategoryOptions(
  baseCategories: readonly string[],
  existingCategories: Array<string | null | undefined>
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const cat of baseCategories) {
    const cleaned = normalizeBookCategoryWhitespace(cat);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  const extras: string[] = [];
  for (const cat of existingCategories) {
    const cleaned = normalizeBookCategoryWhitespace(cat);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      extras.push(cleaned);
    }
  }

  extras.sort((a, b) => a.localeCompare(b));
  return [...result, ...extras];
}

export type BookEditionLang = "ur" | "en" | "ar";

export const BOOK_EDITION_LABELS: Record<BookEditionLang, string> = {
  ur: "اردو",
  en: "English",
  ar: "العربية",
};

export function normalizeBookEditionLang(value?: string | null): BookEditionLang | null {
  const cleaned = (value || "").trim().toLowerCase();
  if (cleaned === "ur" || cleaned === "urdu" || cleaned === "اردو") return "ur";
  if (cleaned === "en" || cleaned === "english") return "en";
  if (cleaned === "ar" || cleaned === "arabic" || cleaned === "العربية") return "ar";
  return null;
}

export type BookEditionItem = {
  id?: string;
  language: BookEditionLang;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  pdfUrl: string | null;
  coverUrl: string | null;
  translator?: string | null;
  editionInfo?: string | null;
  publishedYear?: string | null;
  pages?: number | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
};

export type Book = {
  id: string;
  title: LocalizedTextValue;
  slug: string;
  author?: string | null;
  language?: string | null;
  category: BookCategory;
  format: string;
  pages: number;
  summary: LocalizedTextValue;
  featuredNote: LocalizedTextValue;
  fileUrl?: string | null;
  coverUrl?: string | null;
  editions?: Partial<Record<BookEditionLang, BookEditionItem>>;
  availableLanguages?: BookEditionLang[];
};

export function resolveBookEditionForLanguage(
  book: Book,
  preferredLang?: string | null
): {
  activeEdition: BookEditionItem | null;
  activeLanguage: BookEditionLang | null;
  isExactMatch: boolean;
  availableLanguages: BookEditionLang[];
} {
  const available = (book.availableLanguages || []).filter((lang) => {
    const ed = book.editions?.[lang];
    return Boolean(ed && ed.status === "PUBLISHED" && ed.pdfUrl);
  });

  const normalizedPref = normalizeBookEditionLang(preferredLang);
  if (normalizedPref && available.includes(normalizedPref)) {
    return {
      activeEdition: book.editions?.[normalizedPref] || null,
      activeLanguage: normalizedPref,
      isExactMatch: true,
      availableLanguages: available,
    };
  }

  const fallbackOrder: BookEditionLang[] = ["ur", "en", "ar"];
  const fallbackLang =
    fallbackOrder.find((lang) => available.includes(lang)) || available[0] || null;

  return {
    activeEdition: fallbackLang ? book.editions?.[fallbackLang] || null : null,
    activeLanguage: fallbackLang,
    isExactMatch: !normalizedPref || available.length === 0,
    availableLanguages: available,
  };
}
