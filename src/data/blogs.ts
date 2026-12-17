import type { LocalizedTextValue } from "@/lib/content-localization";

export type PermanentBlogCategory =
  | "Islamic Fiqh & Sharia Rulings"
  | "Hadith & Sciences of Hadith"
  | "Seerah & Authentic Islamic History"
  | "Arabic & Urdu Literature"
  | "Islamic Reformative & Educational Articles";

export type LegacyBlogCategory =
  | "Quran"
  | "Tajweed"
  | "Parenting"
  | "Spirituality"
  | "Study Habits";

export type BlogCategory = PermanentBlogCategory | LegacyBlogCategory;

export type PermanentCategoryMeta = {
  value: PermanentBlogCategory;
  slug: string;
  label: {
    en: string;
    ur: string;
    ar: string;
  };
};

export const PERMANENT_BLOG_CATEGORIES: PermanentCategoryMeta[] = [
  {
    value: "Islamic Fiqh & Sharia Rulings",
    slug: "islamic-fiqh-sharia-rulings",
    label: {
      en: "Islamic Fiqh & Sharia Rulings",
      ur: "اسلامی فقہ اور شرعی احکام",
      ar: "الفقه الإسلامي والأحكام الشرعية",
    },
  },
  {
    value: "Hadith & Sciences of Hadith",
    slug: "hadith-sciences-of-hadith",
    label: {
      en: "Hadith & Sciences of Hadith",
      ur: "حدیث اور علومِ حدیث",
      ar: "الحديث وعلوم الحديث",
    },
  },
  {
    value: "Seerah & Authentic Islamic History",
    slug: "seerah-authentic-islamic-history",
    label: {
      en: "Seerah & Authentic Islamic History",
      ur: "سیرتِ نبوی اور مستند اسلامی تاریخ",
      ar: "السيرة النبوية والتاريخ الإسلامي الموثوق",
    },
  },
  {
    value: "Arabic & Urdu Literature",
    slug: "arabic-urdu-literature",
    label: {
      en: "Arabic & Urdu Literature",
      ur: "عربی اور اردو ادب",
      ar: "الأدب العربي والأردي",
    },
  },
  {
    value: "Islamic Reformative & Educational Articles",
    slug: "islamic-reformative-educational-articles",
    label: {
      en: "Islamic Reformative & Educational Articles",
      ur: "اسلامی اصلاحی اور تعلیمی مضامین",
      ar: "المقالات الإسلامية الإصلاحية والتربوية",
    },
  },
];

export type BlogPost = {
  id: string;
  title: LocalizedTextValue;
  slug: string;
  excerpt: LocalizedTextValue;
  category: BlogCategory;
  categorySlug?: string;
  author: string;
  publishedAt: string;
  readingTime: string;
  tags: string[];
  featuredImage?: string;
  seoTitle?: LocalizedTextValue;
  seoDescription?: LocalizedTextValue;
  scheduledFor?: string;
  primaryLanguage?: "en" | "ur" | "ar";
};
