import { unstable_cache, updateTag } from "next/cache";
import {
  resolveLocalizedInlineText,
  resolveLocalizedRichText,
  type LocalizedTextValue,
} from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import { prisma } from "@/lib/prisma";

const HOMEPAGE_CMS_PUBLISHED_KEY = "homepage_cms_published";
const HOMEPAGE_CMS_DRAFT_KEY = "homepage_cms_draft";
const HOMEPAGE_CMS_PREVIOUS_KEY = "homepage_cms_previous";

export type HomepageSectionKey =
  | "hero"
  | "highlights"
  | "dailyReminder"
  | "dailySlider"
  | "featuredCourses"
  | "about"
  | "methodology"
  | "books"
  | "articles"
  | "askQuestion";

export type HomepageSectionConfig = {
  key: HomepageSectionKey;
  label: string;
  enabled: boolean;
  order: number;
  heading?: LocalizedTextValue;
  description?: LocalizedTextValue;
  ctaLabel?: LocalizedTextValue;
  ctaHref?: string;
  maxItems?: number;
  mobileMaxItems?: number;
};

export type HomepageHighlightItem = {
  id: string;
  title: LocalizedTextValue;
  description: LocalizedTextValue;
  icon: "scholar" | "live" | "bilingual" | "structured" | "award" | "clock";
  enabled: boolean;
};

export type HomepageMethodologyStep = {
  id: string;
  title: LocalizedTextValue;
  detail: LocalizedTextValue;
};

export type HomepageCmsConfig = {
  sections: HomepageSectionConfig[];
  hero: {
    badge: LocalizedTextValue;
    title: LocalizedTextValue;
    description: LocalizedTextValue;
    introNote: LocalizedTextValue;
    primaryCtaLabel: LocalizedTextValue;
    primaryCtaHref: string;
    secondaryCtaLabel: LocalizedTextValue;
    secondaryCtaHref: string;
    imageSrc: string;
    mobileImageSrc: string;
    imageAlt: LocalizedTextValue;
    imagePosition: "center" | "top" | "bottom";
  };
  highlights: HomepageHighlightItem[];
  featuredCourses: {
    maxDesktop: number;
    maxMobile: number;
    orderedCourseIds: string[];
  };
  about: {
    heading: LocalizedTextValue;
    intro: LocalizedTextValue;
    ctaLabel: LocalizedTextValue;
    ctaHref: string;
    portraitSrc: string;
    portraitAlt: LocalizedTextValue;
  };
  methodology: {
    heading: LocalizedTextValue;
    description: LocalizedTextValue;
    steps: HomepageMethodologyStep[];
  };
  books: {
    maxItems: number;
    mode: "latest" | "selected";
    selectedBookIds: string[];
  };
  articles: {
    maxItems: number;
  };
};

function loc(en: string, ur: string, ar: string) {
  return { en, ur, ar };
}

export const defaultHomepageCmsConfig: HomepageCmsConfig = {
  sections: [
    { key: "hero", label: "Hero Section", enabled: true, order: 1 },
    { key: "highlights", label: "Academy Highlights", enabled: true, order: 2 },
    {
      key: "featuredCourses",
      label: "Featured Courses",
      enabled: true,
      order: 3,
      heading: loc(
        "Choose the right Quran and Islamic studies pathway",
        "قرآن اور اسلامی علوم کے لیے درست تعلیمی راستہ منتخب کریں",
        "اختر المسار المناسب للقرآن والدراسات الإسلامية"
      ),
      description: loc(
        "Start with Qaida, Nazra, Hifz, Tajweed, Tafseer, or Dars-e-Nizami through guided online classes.",
        "قاعدہ، ناظرہ، حفظ، تجوید، تفسیر، یا درسِ نظامی کی تعلیم رہنمائی والی آن لائن کلاسز کے ذریعے حاصل کریں۔",
        "ابدأ بالقاعدة أو القراءة أو الحفظ أو التجويد أو التفسير أو درس نظامي من خلال دروس مباشرة موجهة."
      ),
      ctaLabel: loc("View All Courses", "تمام کورسز دیکھیں", "عرض جميع الدورات"),
      ctaHref: "/courses",
      maxItems: 6,
      mobileMaxItems: 3,
    },
    {
      key: "about",
      label: "About Shaykh Abu Ibrahim",
      enabled: true,
      order: 4,
    },
    {
      key: "methodology",
      label: "Teaching Methodology",
      enabled: true,
      order: 5,
    },
    {
      key: "books",
      label: "Books & Publications",
      enabled: true,
      order: 6,
      heading: loc(
        "Islamic Books & Study Resources",
        "اسلامی کتب اور مطالعہ کے وسائل",
        "الكتب الإسلامية ومصادر الدراسة"
      ),
      description: loc(
        "Authentic downloadable PDFs and study guides compiled for students and families.",
        "طلبہ اور خاندانوں کے لیے مرتب کردہ مستند پی ڈی ایف کتب اور تعلیمی رہنما۔",
        "كتب ومذكرات دراسية موثوقة بصيغة PDF للطلاب والعائلات."
      ),
      ctaLabel: loc("View All Books", "تمام کتب دیکھیں", "عرض جميع الكتب"),
      ctaHref: "/books",
      maxItems: 3,
    },
    { key: "dailyReminder", label: "Daily Islamic Reminders", enabled: true, order: 7 },
    { key: "dailySlider", label: "Daily Slider", enabled: true, order: 8 },
    {
      key: "articles",
      label: "Latest Articles",
      enabled: true,
      order: 9,
      maxItems: 3,
    },
    {
      key: "askQuestion",
      label: "Admission & Ask a Question",
      enabled: true,
      order: 10,
      ctaLabel: loc("Apply for Admission", "داخلے کے لیے اپلائی کریں", "قدّم للقبول"),
      ctaHref: "/admission",
    },
  ],
  hero: {
    badge: loc(
      "Authentic Online Islamic Academy",
      "مستند آن لائن اسلامی اکیڈمی",
      "أكاديمية إسلامية موثوقة عبر الإنترنت"
    ),
    title: loc(
      "Learn Quran Online With Authentic Islamic Guidance",
      "مستند اسلامی رہنمائی کے ساتھ آن لائن قرآن سیکھیں",
      "تعلّم القرآن عبر الإنترنت بإرشاد إسلامي موثوق"
    ),
    description: loc(
      "Build a strong foundation in Quran, Hadith and Islamic knowledge through structured online courses designed for children, adults and advanced learners.",
      "بچوں، بڑوں، اور سنجیدہ طلبہ کے لیے ترتیب دیے گئے آن لائن کورسز کے ذریعے قرآن، حدیث، اور اسلامی علوم میں مضبوط بنیاد قائم کریں۔",
      "ابن أساساً قوياً في القرآن والحديث والعلوم الإسلامية من خلال دورات منظمة للأطفال والكبار والدارسين المتقدمين."
    ),
    introNote: loc(
      "Guided by Al-Shaikh Abu Ibrahim Israr Ahmed",
      "زیرِ سرپرستی: الشیخ ابو ابراہیم اسرار احمد",
      "بإشراف الشيخ أبو إبراهيم إسرار أحمد"
    ),
    primaryCtaLabel: loc("Explore Courses", "کورسز دیکھیں", "استكشف الدورات"),
    primaryCtaHref: "/courses",
    secondaryCtaLabel: loc("Apply for Admission", "داخلے کے لیے اپلائی کریں", "قدّم للقبول"),
    secondaryCtaHref: "/admission",
    imageSrc: "/images/hero.webp",
    mobileImageSrc: "",
    imageAlt: loc(
      "Online Quran and Islamic learning",
      "آن لائن قرآن اور اسلامی تعلیم",
      "تعلم القرآن والعلوم الإسلامية عبر الإنترنت"
    ),
    imagePosition: "center",
  },
  highlights: [
    {
      id: "hl-scholar",
      title: loc("Authentic Scholarship", "مستند علمی تدریس", "منهجية علمية موثوقة"),
      description: loc(
        "Grounded in classical Quran, Hadith, and Fiqh sources",
        "قرآن، حدیث اور فقہ کے معتبر ماخذ پر مبنی نصاب",
        "تدريس مبني على مصادر القرآن والحديث والفقه"
      ),
      icon: "scholar",
      enabled: true,
    },
    {
      id: "hl-live",
      title: loc("Individual Attention", "انفرادی توجہ", "متابعة فردية"),
      description: loc(
        "Interactive one-on-one and small-group live sessions",
        "انفرادی اور مختصر گروپ لائیو آن لائن کلاسز",
        "جلسات مباشرة فردية ومجموعات صغيرة"
      ),
      icon: "live",
      enabled: true,
    },
    {
      id: "hl-bilingual",
      title: loc("Multilingual Instruction", "متعدد زبانوں میں تعلیم", "تعليم متعدد اللغات"),
      description: loc(
        "Dedicated English, Urdu, and Arabic study tracks",
        "انگریزی، اردو اور عربی میں علیحدہ تعلیمی سہولت",
        "مسارات تعليمية مخصصة بالعربية والأردية والإنجليزية"
      ),
      icon: "bilingual",
      enabled: true,
    },
    {
      id: "hl-structured",
      title: loc("Structured Learning", "منظم تعلیمی مراحل", "مراحل دراسية واضحة"),
      description: loc(
        "Clear weekly curriculum and flexible worldwide timings",
        "واضح ہفتہ وار نظامِ تعلیم اور عالمی اوقات کی سہولت",
        "خطة أسبوعية منظمة ومواعيد مرنة عالمياً"
      ),
      icon: "structured",
      enabled: true,
    },
  ],
  featuredCourses: {
    maxDesktop: 6,
    maxMobile: 3,
    orderedCourseIds: [],
  },
  about: {
    heading: loc(
      "Guided by Classical Scholarship & Sincere Mentorship",
      "مستند علمی رہنمائی اور مخلصانہ تربیت",
      "إشراف علمي أصيل وتوجيه تربوي مخلص"
    ),
    intro: loc(
      "Shaykh Abu Ibrahim Islamic Academy connects students and families worldwide with structured Quran, Tajweed, Hadith, Fiqh, and Arabic instruction rooted in clarity, adab, and steady weekly progress.",
      "شیخ ابو ابراہیم اسلامی اکیڈمی دنیا بھر کے طلبہ اور خاندانوں کو قرآن، تجوید، حدیث، فقہ اور عربی کی منظم تعلیم فراہم کرتی ہے جو وضاحت، ادب اور مستقل پیش رفت پر مبنی ہے۔",
      "تربط أكاديمية الشيخ أبو إبراهيم الإسلامية الطلاب والعائلات حول العالم بتعليم منظم للقرآن والتجويد والحديث والفقه والعربية."
    ),
    ctaLabel: loc("Learn More", "مزید جانیں", "اقرأ المزيد"),
    ctaHref: "/about",
    portraitSrc: "/images/logo-transparent.webp",
    portraitAlt: loc(
      "Shaykh Abu Ibrahim Islamic Academy",
      "شیخ ابو ابراہیم اسلامی اکیڈمی",
      "أكاديمية الشيخ أبو إبراهيم الإسلامية"
    ),
  },
  methodology: {
    heading: loc(
      "A calm, structured approach to authentic Islamic learning",
      "مستند اسلامی تعلیم کے لیے پرسکون اور منظم انداز",
      "أسلوب هادئ ومنظم لتعلم العلوم الإسلامية الأصيلة"
    ),
    description: loc(
      "Every student receives personal attention, clear weekly goals, and consistent teacher feedback.",
      "ہر طالب علم کو انفرادی توجہ، واضح ہفتہ وار اہداف اور استاد کی مستقل رہنمائی فراہم کی جاتی ہے۔",
      "يحصل كل طالب على متابعة شخصية وأهداف أسبوعية واضحة وتوجيه مستمر من المعلم."
    ),
    steps: [
      {
        id: "step-1",
        title: loc("Personal Assessment", "ابتدائی تعلیمی جائزہ", "تقييم المستوى الشخصي"),
        detail: loc(
          "We begin by understanding the student's reading level, age, schedule, and learning goals.",
          "طالب علم کی موجودہ سطح، عمر، وقت اور تعلیمی مقاصد کے مطابق درست کورس کا انتخاب کیا جاتا ہے۔",
          "نبدأ بمعرفة مستوى القراءة والعمر والجدول المناسب والأهداف التعليمية للطالب."
        ),
      },
      {
        id: "step-2",
        title: loc("Scholarly Instruction", "لائیو علمی تدریس", "تدريس مباشر موجه"),
        detail: loc(
          "Classes focus on accurate pronunciation, classical understanding, and steady weekly progression.",
          "کلاسز میں درست مخارج، فہمِ دین اور مرحلہ وار علمی پختگی پر خصوصی توجہ دی جاتی ہے۔",
          "تركز الدروس على صحة النطق والفهم الأصيل والتدرج الأسبوعي الثابت."
        ),
      },
      {
        id: "step-3",
        title: loc("Guided Practice & Revision", "دہرائی اور تربیت", "المراجعة والتوجيه"),
        detail: loc(
          "Regular revision, moral guidance, and family communication keep learning grounded and consistent.",
          "باقاعدہ دہرائی، اخلاقی تربیت اور والدین کے ساتھ رابطہ تعلیم کو مضبوط بناتا ہے۔",
          "المراجعة المنتظمة والتوجيه التربوي والتواصل الأسري تحفظ استمرارية التعلم."
        ),
      },
    ],
  },
  books: {
    maxItems: 3,
    mode: "latest",
    selectedBookIds: [],
  },
  articles: {
    maxItems: 3,
  },
};

export function isSafeHomepageHref(href?: string | null): boolean {
  const val = (href || "").trim();
  if (!val) return false;
  if (val.startsWith("/")) return !val.startsWith("//");
  return /^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(val);
}

export function isSafeAssetSrc(src?: string | null): boolean {
  const val = (src || "").trim();
  if (!val) return true;
  if (val.startsWith("/")) return !val.startsWith("//");
  return /^https:\/\//i.test(val);
}

function mergeWithDefaults(raw: unknown): HomepageCmsConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return defaultHomepageCmsConfig;
  }
  const obj = raw as Partial<HomepageCmsConfig>;

  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  const defaultMap = new Map(
    defaultHomepageCmsConfig.sections.map((s) => [s.key, s])
  );
  const mergedSections: HomepageSectionConfig[] = [];
  const seen = new Set<HomepageSectionKey>();

  for (const s of rawSections) {
    if (!s || typeof s !== "object") continue;
    const def = defaultMap.get(s.key);
    if (!def || seen.has(s.key)) continue;
    seen.add(s.key);
    mergedSections.push({
      ...def,
      ...s,
      enabled: typeof s.enabled === "boolean" ? s.enabled : def.enabled,
      order: typeof s.order === "number" && Number.isFinite(s.order) ? s.order : def.order,
    });
  }

  for (const def of defaultHomepageCmsConfig.sections) {
    if (!seen.has(def.key)) {
      mergedSections.push(def);
    }
  }

  mergedSections.sort((a, b) => a.order - b.order);

  return {
    sections: mergedSections,
    hero: { ...defaultHomepageCmsConfig.hero, ...(obj.hero || {}) },
    highlights:
      Array.isArray(obj.highlights) && obj.highlights.length > 0
        ? obj.highlights
        : defaultHomepageCmsConfig.highlights,
    featuredCourses: {
      ...defaultHomepageCmsConfig.featuredCourses,
      ...(obj.featuredCourses || {}),
      orderedCourseIds: Array.isArray(obj.featuredCourses?.orderedCourseIds)
        ? obj.featuredCourses.orderedCourseIds
        : [],
    },
    about: { ...defaultHomepageCmsConfig.about, ...(obj.about || {}) },
    methodology: {
      ...defaultHomepageCmsConfig.methodology,
      ...(obj.methodology || {}),
      steps:
        Array.isArray(obj.methodology?.steps) && obj.methodology.steps.length > 0
          ? obj.methodology.steps
          : defaultHomepageCmsConfig.methodology.steps,
    },
    books: {
      ...defaultHomepageCmsConfig.books,
      ...(obj.books || {}),
      selectedBookIds: Array.isArray(obj.books?.selectedBookIds)
        ? obj.books.selectedBookIds
        : [],
    },
    articles: {
      ...defaultHomepageCmsConfig.articles,
      ...(obj.articles || {}),
    },
  };
}

export function validateHomepageCmsConfig(raw: unknown):
  | { ok: true; config: HomepageCmsConfig }
  | { ok: false; message: string } {
  const merged = mergeWithDefaults(raw);

  if (!isSafeAssetSrc(merged.hero.imageSrc) || !isSafeAssetSrc(merged.hero.mobileImageSrc)) {
    return { ok: false, message: "Hero image URL must be a valid local path or HTTPS URL." };
  }
  if (!isSafeAssetSrc(merged.about.portraitSrc)) {
    return { ok: false, message: "About portrait URL must be a valid local path or HTTPS URL." };
  }
  if (
    !isSafeHomepageHref(merged.hero.primaryCtaHref) ||
    !isSafeHomepageHref(merged.hero.secondaryCtaHref) ||
    !isSafeHomepageHref(merged.about.ctaHref)
  ) {
    return { ok: false, message: "CTA links must be internal paths (/...) or approved WhatsApp URLs." };
  }

  for (const section of merged.sections) {
    if (section.ctaHref && !isSafeHomepageHref(section.ctaHref)) {
      return {
        ok: false,
        message: `Invalid CTA destination for ${section.label}.`,
      };
    }
  }

  merged.featuredCourses.maxDesktop = Math.min(
    12,
    Math.max(1, Math.round(Number(merged.featuredCourses.maxDesktop) || 6))
  );
  merged.featuredCourses.maxMobile = Math.min(
    12,
    Math.max(1, Math.round(Number(merged.featuredCourses.maxMobile) || 3))
  );
  merged.books.maxItems = Math.min(
    12,
    Math.max(1, Math.round(Number(merged.books.maxItems) || 3))
  );
  merged.articles.maxItems = Math.min(
    12,
    Math.max(1, Math.round(Number(merged.articles.maxItems) || 3))
  );

  return { ok: true, config: merged };
}

async function readCmsKeyUncached(key: string): Promise<HomepageCmsConfig | null> {
  try {
    const row = await prisma.setting.findUnique({ where: { key } });
    if (!row) return null;
    return mergeWithDefaults(row.value);
  } catch {
    return null;
  }
}

const getCachedPublishedHomepageCms = unstable_cache(
  async () => {
    const published = await readCmsKeyUncached(HOMEPAGE_CMS_PUBLISHED_KEY);
    return published ?? defaultHomepageCmsConfig;
  },
  ["homepage-cms-published"],
  { tags: ["homepage-cms"], revalidate: 300 }
);

export async function getPublishedHomepageCms(): Promise<HomepageCmsConfig> {
  return getCachedPublishedHomepageCms();
}

export async function getAdminHomepageCmsState() {
  const [published, draft, previous] = await Promise.all([
    readCmsKeyUncached(HOMEPAGE_CMS_PUBLISHED_KEY),
    readCmsKeyUncached(HOMEPAGE_CMS_DRAFT_KEY),
    readCmsKeyUncached(HOMEPAGE_CMS_PREVIOUS_KEY),
  ]);

  const effectivePublished = published ?? defaultHomepageCmsConfig;
  return {
    published: effectivePublished,
    draft: draft ?? effectivePublished,
    hasDraft: Boolean(draft),
    hasPrevious: Boolean(previous),
  };
}

export async function saveHomepageCmsDraft(config: HomepageCmsConfig) {
  await prisma.setting.upsert({
    where: { key: HOMEPAGE_CMS_DRAFT_KEY },
    create: { key: HOMEPAGE_CMS_DRAFT_KEY, value: config },
    update: { value: config },
  });
}

export async function publishHomepageCms(config: HomepageCmsConfig) {
  const currentPublished = await readCmsKeyUncached(HOMEPAGE_CMS_PUBLISHED_KEY);
  if (currentPublished) {
    await prisma.setting.upsert({
      where: { key: HOMEPAGE_CMS_PREVIOUS_KEY },
      create: { key: HOMEPAGE_CMS_PREVIOUS_KEY, value: currentPublished },
      update: { value: currentPublished },
    });
  }

  await prisma.setting.upsert({
    where: { key: HOMEPAGE_CMS_PUBLISHED_KEY },
    create: { key: HOMEPAGE_CMS_PUBLISHED_KEY, value: config },
    update: { value: config },
  });

  await prisma.setting.deleteMany({
    where: { key: HOMEPAGE_CMS_DRAFT_KEY },
  });

  updateTag("homepage-cms");
}

export async function discardHomepageCmsDraft() {
  await prisma.setting.deleteMany({
    where: { key: HOMEPAGE_CMS_DRAFT_KEY },
  });
}

export async function restorePreviousHomepageCms() {
  const previous = await readCmsKeyUncached(HOMEPAGE_CMS_PREVIOUS_KEY);
  if (!previous) {
    return null;
  }

  await prisma.setting.upsert({
    where: { key: HOMEPAGE_CMS_PUBLISHED_KEY },
    create: { key: HOMEPAGE_CMS_PUBLISHED_KEY, value: previous },
    update: { value: previous },
  });

  await prisma.setting.deleteMany({
    where: { key: HOMEPAGE_CMS_DRAFT_KEY },
  });

  updateTag("homepage-cms");
  return previous;
}

export function resolveCmsText(
  value: LocalizedTextValue | undefined,
  locale: SiteLocale,
  fallback = ""
): string {
  if (!value) return fallback;
  const resolved =
    resolveLocalizedRichText(value, locale).trim() ||
    resolveLocalizedInlineText(value, locale).trim();
  if (resolved) return resolved;
  const enFallback =
    resolveLocalizedRichText(value, "en").trim() ||
    resolveLocalizedInlineText(value, "en").trim();
  return enFallback || fallback;
}
