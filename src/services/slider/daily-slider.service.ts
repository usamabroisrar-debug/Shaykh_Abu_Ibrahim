import { randomUUID } from "node:crypto";
import { unstable_cache, updateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isSafeUrl } from "@/lib/security";
import { deleteStoredUpload } from "@/lib/upload-storage";
import type { SiteLocale } from "@/lib/locale";

export const DAILY_SLIDER_SETTING_KEY = "daily_guidance_slides";

export type DailySlideCategory = "hadith" | "fiqh" | "arabic" | "reminder";

export type DailyGuidanceSlide = {
  id: string;
  category: DailySlideCategory;
  title: Record<"en" | "ur" | "ar", string>;
  description: Record<"en" | "ur" | "ar", string>;
  imageUrl: string;
  readMoreUrl: string;
  order: number;
  active: boolean;
  startsAt?: string;
  endsAt?: string;
};

const defaultSlides: DailyGuidanceSlide[] = [
  {
    id: "default-hadith-1",
    category: "hadith",
    title: {
      en: "Hadith of the Day: Excellence in Seeking Sacred Knowledge",
      ur: "حدیثِ نبوی ﷺ: علمِ دین سیکھنے کی فضیلت",
      ar: "حديث اليوم: فضل طلب العلم الشرعي",
    },
    description: {
      en: "Whoever treads a path seeking knowledge, Allah makes easy for them a path to Paradise. (Sahih Muslim)",
      ur: "جو شخص علم کی تلاش میں کسی راستے پر چلتا ہے، اللہ تعالیٰ اس کے لیے جنت کا راستہ آسان فرما دیتا ہے۔ (صحیح مسلم)",
      ar: "من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة. (صحيح مسلم)",
    },
    imageUrl: "/images/courses/hadith-studies.webp",
    readMoreUrl: "/courses",
    order: 1,
    active: true,
  },
  {
    id: "default-fiqh-2",
    category: "fiqh",
    title: {
      en: "Islamic Fiqh: Sincerity & Precision in Daily Worship",
      ur: "فقہِ اسلامی: روزمرہ عبادات میں اخلاص اور درستگی",
      ar: "الفقه الإسلامي: الإخلاص والإتقان في العبادات اليومية",
    },
    description: {
      en: "Sound action rests upon authentic knowledge. Learn the foundational rulings of purification, prayer, and character.",
      ur: "درست عمل کی بنیاد صحیح علم پر ہے۔ طہارت، نماز اور اخلاق کے بنیادی شرعی احکام مستند انداز میں سیکھیں۔",
      ar: "صحة العمل تقوم على العلم الموثوق. تعلّم أحكام الطهارة والصلاة والأخلاق بمنهجية واضحة.",
    },
    imageUrl: "/images/courses/fiqh.webp",
    readMoreUrl: "/blog",
    order: 2,
    active: true,
  },
  {
    id: "default-arabic-3",
    category: "arabic",
    title: {
      en: "Arabic Literary Wisdom: Language of the Quran",
      ur: "ادبِ عربی: قرآنِ مجید کی زبان سے براہِ راست تعلق",
      ar: "من روائع الأدب العربي: لغة القرآن الكريم",
    },
    description: {
      en: "Understanding classical Arabic unlocks the eloquence of revelation and deepens reflection during recitation.",
      ur: "عربی زبان و ادب کی سمجھ قرآنِ مجید کی فصاحت و بلاغت اور تلاوت میں تدبر کے دروازے کھولتی ہے۔",
      ar: "إتقان العربية يفتح آفاق فهم بلاغة القرآن الكريم ويعين على التدبر والخشوع.",
    },
    imageUrl: "/images/courses/quran-translation.webp",
    readMoreUrl: "/courses",
    order: 3,
    active: true,
  },
  {
    id: "default-reminder-4",
    category: "reminder",
    title: {
      en: "Daily Reminder: Consistency in Quran & Tarbiyah",
      ur: "روزانہ نصیحت: تلاوتِ قرآن اور تربیت میں استقامت",
      ar: "تذكير يومي: المداومة على القرآن والتربية",
    },
    description: {
      en: "Small, consistent daily deeds are most beloved to Allah. Reserve a daily portion for Quran recitation and reflection.",
      ur: "اللہ تعالیٰ کے نزدیک سب سے محبوب عمل وہ ہے جو ہمیشہ کیا جائے، خواہ تھوڑا ہو۔ روزانہ قرآن کے لیے وقت مقرر کریں۔",
      ar: "أحب الأعمال إلى الله أدومها وإن قلّ. اجعل لنفسك وردًا يوميًا من التلاوة والتدبر.",
    },
    imageUrl: "/images/courses/tajweed-master.webp",
    readMoreUrl: "/contact",
    order: 4,
    active: true,
  },
];

function sanitizeSlide(raw: unknown, index: number): DailyGuidanceSlide | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const item = raw as Record<string, unknown>;
  const category = (["hadith", "fiqh", "arabic", "reminder"].includes(String(item.category))
    ? String(item.category)
    : "reminder") as DailySlideCategory;

  const titleObj = (item.title && typeof item.title === "object" ? item.title : {}) as Record<
    string,
    unknown
  >;
  const descObj = (item.description && typeof item.description === "object"
    ? item.description
    : {}) as Record<string, unknown>;

  const imageUrl =
    typeof item.imageUrl === "string" && isSafeUrl(item.imageUrl)
      ? item.imageUrl.trim()
      : "/images/hero.webp";
  const readMoreUrl =
    typeof item.readMoreUrl === "string" && isSafeUrl(item.readMoreUrl)
      ? item.readMoreUrl.trim()
      : "/courses";

  return {
    id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : `slide-${index + 1}`,
    category,
    title: {
      en: String(titleObj.en || "").trim(),
      ur: String(titleObj.ur || "").trim(),
      ar: String(titleObj.ar || "").trim(),
    },
    description: {
      en: String(descObj.en || "").trim(),
      ur: String(descObj.ur || "").trim(),
      ar: String(descObj.ar || "").trim(),
    },
    imageUrl,
    readMoreUrl,
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index + 1,
    active: item.active !== false,
    startsAt: typeof item.startsAt === "string" ? item.startsAt.trim() : undefined,
    endsAt: typeof item.endsAt === "string" ? item.endsAt.trim() : undefined,
  };
}

async function readSlidesDirect(): Promise<DailyGuidanceSlide[]> {
  const record = await prisma.setting.findUnique({
    where: { key: DAILY_SLIDER_SETTING_KEY },
  });

  if (!record || !Array.isArray(record.value)) {
    return defaultSlides;
  }

  return record.value
    .map((item, idx) => sanitizeSlide(item, idx))
    .filter((item): item is DailyGuidanceSlide => Boolean(item))
    .sort((a, b) => a.order - b.order);
}

const getCachedSlides = unstable_cache(
  async (): Promise<DailyGuidanceSlide[]> => {
    try {
      return await readSlidesDirect();
    } catch {
      return defaultSlides;
    }
  },
  ["daily-guidance-slides"],
  { revalidate: 300, tags: [`setting:${DAILY_SLIDER_SETTING_KEY}`] }
);

export async function getAllDailyGuidanceSlides(): Promise<DailyGuidanceSlide[]> {
  return getCachedSlides();
}

export async function getActiveDailyGuidanceSlides(): Promise<DailyGuidanceSlide[]> {
  const slides = await getCachedSlides();
  const today = new Date().toISOString().slice(0, 10);

  return slides.filter((slide) => {
    if (!slide.active) return false;
    if (slide.startsAt && slide.startsAt > today) return false;
    if (slide.endsAt && slide.endsAt < today) return false;
    return true;
  });
}

export function pickSlideText(
  bucket: Record<"en" | "ur" | "ar", string>,
  locale: SiteLocale
): string {
  return bucket[locale] || bucket.en || bucket.ur || bucket.ar || "";
}

async function persistSlides(slides: DailyGuidanceSlide[]): Promise<DailyGuidanceSlide[]> {
  const normalized = slides
    .map((slide, idx) => ({ ...slide, order: idx + 1 }))
    .sort((a, b) => a.order - b.order);

  await prisma.setting.upsert({
    where: { key: DAILY_SLIDER_SETTING_KEY },
    update: { value: normalized as unknown as Prisma.InputJsonValue },
    create: {
      key: DAILY_SLIDER_SETTING_KEY,
      value: normalized as unknown as Prisma.InputJsonValue,
    },
  });

  updateTag(`setting:${DAILY_SLIDER_SETTING_KEY}`);
  return normalized;
}

export async function upsertDailyGuidanceSlide(
  input: Omit<DailyGuidanceSlide, "id"> & { id?: string }
) {
  const existing = await readSlidesDirect();
  const id = input.id?.trim() || `slide-${randomUUID().slice(0, 8)}`;
  const nextSlide: DailyGuidanceSlide = {
    ...input,
    id,
  };

  const existsIndex = existing.findIndex((item) => item.id === id);
  const updated =
    existsIndex >= 0
      ? existing.map((item, idx) => (idx === existsIndex ? nextSlide : item))
      : [...existing, nextSlide];

  updated.sort((a, b) => a.order - b.order);
  const persisted = await persistSlides(updated);
  return { slide: nextSlide, slides: persisted };
}

export async function deleteDailyGuidanceSlide(id: string) {
  const existing = await readSlidesDirect();
  const target = existing.find((item) => item.id === id);
  if (!target) {
    throw new Error("SLIDE_NOT_FOUND");
  }

  const remaining = existing.filter((item) => item.id !== id);
  const persisted = await persistSlides(remaining);

  const verified = await readSlidesDirect();
  if (verified.some((item) => item.id === id)) {
    throw new Error("SLIDE_DELETE_UNCONFIRMED");
  }

  const stillReferenced = verified.some((item) => item.imageUrl === target.imageUrl);
  if (!stillReferenced && target.imageUrl) {
    await deleteStoredUpload(target.imageUrl);
  }

  return { deletedSlide: target, slides: persisted };
}

export async function toggleDailyGuidanceSlide(id: string, active: boolean) {
  const existing = await readSlidesDirect();
  if (!existing.some((item) => item.id === id)) {
    throw new Error("SLIDE_NOT_FOUND");
  }
  const updated = existing.map((item) => (item.id === id ? { ...item, active } : item));
  return persistSlides(updated);
}

export async function reorderDailyGuidanceSlide(id: string, direction: "up" | "down") {
  const existing = [...(await readSlidesDirect())].sort((a, b) => a.order - b.order);
  const index = existing.findIndex((item) => item.id === id);
  if (index < 0) {
    throw new Error("SLIDE_NOT_FOUND");
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= existing.length) {
    return existing;
  }

  const [moved] = existing.splice(index, 1);
  existing.splice(targetIndex, 0, moved);
  return persistSlides(existing);
}
