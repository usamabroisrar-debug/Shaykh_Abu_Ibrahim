import { unstable_cache, updateTag } from "next/cache";
import { type PublishStatus, type ReminderCategory } from "@prisma/client";
import type { SiteLocale } from "@/lib/locale";
import { prisma } from "@/lib/prisma";
import { shouldUseDatabaseReads } from "@/lib/server";
import { normalizeSlug } from "@/utils/slug";

export type DailyReminderCategory = "QURAN" | "HADITH" | "FIQH" | "NASEEHAH" | "QUOTE";

export const REMINDER_CATEGORIES: Array<{
  value: DailyReminderCategory;
  label: Record<SiteLocale, string>;
}> = [
  { value: "QURAN", label: { en: "Quran", ur: "قرآن", ar: "القرآن" } },
  { value: "HADITH", label: { en: "Hadith", ur: "حدیث", ar: "الحديث" } },
  { value: "FIQH", label: { en: "Fiqh", ur: "فقہ", ar: "الفقه" } },
  { value: "NASEEHAH", label: { en: "Naseehah", ur: "نصیحت", ar: "نصيحة" } },
  { value: "QUOTE", label: { en: "Quotes", ur: "اقوال", ar: "أقوال" } },
];

export type DailyReminderRecord = {
  id: string;
  slug: string;
  category: DailyReminderCategory;
  title: string;
  shortDescription: string | null;
  arabicText: string | null;
  englishTranslation: string | null;
  urduTranslation: string | null;
  sourceReference: string | null;
  authenticityGrade: string | null;
  publishedDate: string;
  status: PublishStatus;
  localeContent: {
    title?: Partial<Record<SiteLocale, string>>;
    shortDescription?: Partial<Record<SiteLocale, string>>;
  } | null;
  updatedAt: string;
};

function mapReminder(row: {
  id: string;
  slug: string;
  category: ReminderCategory;
  title: string;
  shortDescription: string | null;
  arabicText: string | null;
  englishTranslation: string | null;
  urduTranslation: string | null;
  sourceReference: string | null;
  authenticityGrade: string | null;
  publishedDate: Date;
  status: PublishStatus;
  localeContent: unknown;
  updatedAt: Date;
}): DailyReminderRecord {
  const lc =
    row.localeContent && typeof row.localeContent === "object" && !Array.isArray(row.localeContent)
      ? (row.localeContent as DailyReminderRecord["localeContent"])
      : null;

  return {
    id: row.id,
    slug: row.slug,
    category: row.category as DailyReminderCategory,
    title: row.title,
    shortDescription: row.shortDescription,
    arabicText: row.arabicText,
    englishTranslation: row.englishTranslation,
    urduTranslation: row.urduTranslation,
    sourceReference: row.sourceReference,
    authenticityGrade: row.authenticityGrade,
    publishedDate: row.publishedDate.toISOString(),
    status: row.status,
    localeContent: lc,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function getReminderCategoryLabel(category: DailyReminderCategory, locale: SiteLocale): string {
  return REMINDER_CATEGORIES.find((item) => item.value === category)?.label[locale] || category;
}

export function getReminderLocalizedTitle(reminder: DailyReminderRecord, locale: SiteLocale): string {
  if (locale === "en") return reminder.title;
  return reminder.localeContent?.title?.[locale]?.trim() || reminder.title;
}

export function getReminderLocalizedDescription(
  reminder: DailyReminderRecord,
  locale: SiteLocale
): string | null {
  if (locale === "en") return reminder.shortDescription;
  return reminder.localeContent?.shortDescription?.[locale]?.trim() || reminder.shortDescription;
}

async function buildUniqueReminderSlug(baseValue: string, existingId?: string) {
  const baseSlug = normalizeSlug(baseValue) || "daily-reminder";
  let candidate = baseSlug;
  let suffix = 2;

  while (true) {
    const existing = await prisma.dailyReminder.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === existingId) {
      return candidate;
    }
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
}

const getCachedLatestReminders = unstable_cache(
  async (): Promise<DailyReminderRecord[]> => {
    if (!shouldUseDatabaseReads()) return [];
    try {
      const rows = await prisma.dailyReminder.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ publishedDate: "desc" }, { createdAt: "desc" }],
        take: 10,
      });
      return rows.map(mapReminder);
    } catch {
      return [];
    }
  },
  ["daily-reminders-latest"],
  { revalidate: 300, tags: ["daily-reminders"] }
);

export async function getLatestPublishedReminders(): Promise<DailyReminderRecord[]> {
  return getCachedLatestReminders();
}

export async function getPublishedRemindersArchive(options?: {
  category?: string;
  query?: string;
  date?: string;
  page?: number;
  pageSize?: number;
}) {
  if (!shouldUseDatabaseReads()) {
    return { items: [] as DailyReminderRecord[], total: 0, page: 1, totalPages: 1 };
  }

  const pageSize = Math.min(24, Math.max(1, options?.pageSize || 12));
  const page = Math.max(1, options?.page || 1);
  const category = options?.category?.toUpperCase().trim();
  const query = options?.query?.trim();
  const dateStr = options?.date?.trim();

  const where: Record<string, unknown> = {
    status: "PUBLISHED",
  };

  if (category && ["QURAN", "HADITH", "FIQH", "NASEEHAH", "QUOTE"].includes(category)) {
    where.category = category;
  }

  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const start = new Date(`${dateStr}T00:00:00.000Z`);
    const end = new Date(`${dateStr}T23:59:59.999Z`);
    where.publishedDate = { gte: start, lte: end };
  }

  if (query) {
    where.OR = [
      { title: { contains: query, mode: "insensitive" } },
      { shortDescription: { contains: query, mode: "insensitive" } },
      { arabicText: { contains: query, mode: "insensitive" } },
      { englishTranslation: { contains: query, mode: "insensitive" } },
      { urduTranslation: { contains: query, mode: "insensitive" } },
      { sourceReference: { contains: query, mode: "insensitive" } },
    ];
  }

  try {
    const [total, rows] = await Promise.all([
      prisma.dailyReminder.count({ where }),
      prisma.dailyReminder.findMany({
        where,
        orderBy: [{ publishedDate: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items: rows.map(mapReminder),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  } catch {
    return { items: [] as DailyReminderRecord[], total: 0, page: 1, totalPages: 1 };
  }
}

export async function getPublishedReminderBySlug(slug: string): Promise<{
  reminder: DailyReminderRecord;
  prev: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
} | null> {
  if (!shouldUseDatabaseReads()) return null;

  try {
    const row = await prisma.dailyReminder.findFirst({
      where: { slug, status: "PUBLISHED" },
    });
    if (!row) return null;

    const [newerRow, olderRow] = await Promise.all([
      prisma.dailyReminder.findFirst({
        where: {
          status: "PUBLISHED",
          OR: [
            { publishedDate: { gt: row.publishedDate } },
            { publishedDate: row.publishedDate, createdAt: { gt: row.createdAt } },
          ],
        },
        orderBy: [{ publishedDate: "asc" }, { createdAt: "asc" }],
        select: { slug: true, title: true },
      }),
      prisma.dailyReminder.findFirst({
        where: {
          status: "PUBLISHED",
          OR: [
            { publishedDate: { lt: row.publishedDate } },
            { publishedDate: row.publishedDate, createdAt: { lt: row.createdAt } },
          ],
        },
        orderBy: [{ publishedDate: "desc" }, { createdAt: "desc" }],
        select: { slug: true, title: true },
      }),
    ]);

    return {
      reminder: mapReminder(row),
      next: newerRow,
      prev: olderRow,
    };
  } catch {
    return null;
  }
}

export async function getAllPublishedReminderSlugs(): Promise<
  Array<{ slug: string; updatedAt: Date }>
> {
  if (!shouldUseDatabaseReads()) return [];
  try {
    return await prisma.dailyReminder.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
      orderBy: { publishedDate: "desc" },
    });
  } catch {
    return [];
  }
}

export async function getAdminReminders(): Promise<DailyReminderRecord[]> {
  try {
    const rows = await prisma.dailyReminder.findMany({
      orderBy: [{ publishedDate: "desc" }, { createdAt: "desc" }],
    });
    return rows.map(mapReminder);
  } catch {
    return [];
  }
}

export async function upsertAdminReminder(input: {
  id?: string;
  category: DailyReminderCategory;
  title: string;
  shortDescription?: string;
  arabicText?: string;
  englishTranslation?: string;
  urduTranslation?: string;
  sourceReference?: string;
  authenticityGrade?: string;
  publishedDate?: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  localeContent?: DailyReminderRecord["localeContent"];
  createdById?: string;
}) {
  const title = input.title.trim();
  const slug = await buildUniqueReminderSlug(title, input.id);
  const parsedDate =
    input.publishedDate && !Number.isNaN(Date.parse(input.publishedDate))
      ? new Date(input.publishedDate)
      : new Date();

  const data = {
    slug,
    category: input.category,
    title,
    shortDescription: input.shortDescription?.trim() || null,
    arabicText: input.arabicText?.trim() || null,
    englishTranslation: input.englishTranslation?.trim() || null,
    urduTranslation: input.urduTranslation?.trim() || null,
    sourceReference: input.sourceReference?.trim() || null,
    authenticityGrade: input.authenticityGrade?.trim() || null,
    publishedDate: parsedDate,
    status: input.status,
    localeContent: input.localeContent ?? undefined,
  };

  const saved = input.id
    ? await prisma.dailyReminder.update({
        where: { id: input.id },
        data,
      })
    : await prisma.dailyReminder.create({
        data: {
          ...data,
          createdById: input.createdById || null,
        },
      });

  updateTag("daily-reminders");
  return mapReminder(saved);
}

export async function toggleAdminReminderStatus(
  id: string,
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
) {
  const updated = await prisma.dailyReminder.update({
    where: { id },
    data: { status },
  });
  updateTag("daily-reminders");
  return mapReminder(updated);
}

export async function deleteAdminReminder(id: string) {
  const existing = await prisma.dailyReminder.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    throw new Error("REMINDER_NOT_FOUND");
  }
  await prisma.dailyReminder.delete({ where: { id } });
  updateTag("daily-reminders");
}

export async function getUserBookmarkedReminderIds(userId?: string | null): Promise<string[]> {
  if (!userId) return [];
  try {
    const rows = await prisma.dailyReminderBookmark.findMany({
      where: { userId },
      select: { reminderId: true },
    });
    return rows.map((r) => r.reminderId);
  } catch {
    return [];
  }
}

export async function toggleReminderBookmark(userId: string, reminderId: string) {
  const existing = await prisma.dailyReminderBookmark.findUnique({
    where: {
      userId_reminderId: { userId, reminderId },
    },
  });

  if (existing) {
    await prisma.dailyReminderBookmark.delete({
      where: { id: existing.id },
    });
    return { bookmarked: false };
  }

  await prisma.dailyReminderBookmark.create({
    data: { userId, reminderId },
  });
  return { bookmarked: true };
}
