import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Container, Section } from "@/components/shared";
import { auth } from "@/lib/auth";
import type { SiteLocale } from "@/lib/locale";
import {
  getPublishedReminderBySlug,
  getReminderCategoryLabel,
  getReminderLocalizedDescription,
  getReminderLocalizedTitle,
  getUserBookmarkedReminderIds,
} from "@/services/reminder/daily-reminder.service";
import { BookmarkReminderButton } from "./BookmarkReminderButton";
import styles from "./Reminders.module.css";

function formatDate(iso: string, locale: SiteLocale) {
  try {
    return new Intl.DateTimeFormat(
      locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-SA" : "en-US",
      { dateStyle: "long" }
    ).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export async function DailyReminderDetailPage({
  slug,
  locale = "en",
}: {
  slug: string;
  locale?: SiteLocale;
}) {
  const [data, session] = await Promise.all([getPublishedReminderBySlug(slug), auth()]);

  if (!data) {
    notFound();
  }

  const { reminder, prev, next } = data;
  const bookmarkedIds = session?.user?.id
    ? await getUserBookmarkedReminderIds(session.user.id)
    : [];
  const isBookmarked = bookmarkedIds.includes(reminder.id);
  const title = getReminderLocalizedTitle(reminder, locale);
  const description = getReminderLocalizedDescription(reminder, locale);
  const baseRoute = locale === "en" ? "/daily-reminders" : `/locale/${locale}/daily-reminders`;

  const copy = {
    en: {
      back: "Back to Daily Reminders",
      english: "English Translation",
      urdu: "Urdu Translation",
      reference: "Source Reference",
      authenticity: "Authenticity Grade",
      prev: "Older Reminder",
      next: "Newer Reminder",
      save: "Save Reminder",
      saved: "Saved",
    },
    ur: {
      back: "تمام یاددہانیوں پر واپس جائیں",
      english: "انگریزی ترجمہ",
      urdu: "اردو ترجمہ",
      reference: "حوالہ",
      authenticity: "درجہ / سند",
      prev: "پچھلی یاددہانی",
      next: "اگلی یاددہانی",
      save: "محفوظ کریں",
      saved: "محفوظ شدہ",
    },
    ar: {
      back: "العودة إلى التذكيرات اليومية",
      english: "الترجمة الإنجليزية",
      urdu: "الترجمة الأردية",
      reference: "المرجع",
      authenticity: "الدرجة",
      prev: "التذكير الأقدم",
      next: "التذكير الأحدث",
      save: "حفظ التذكير",
      saved: "محفوظ",
    },
  }[locale];

  return (
    <Section variant="white">
      <Container>
        <div className={styles.detailWrap}>
          <div>
            <Link href={baseRoute} className={styles.navBtn}>
              <ChevronLeft size={14} aria-hidden="true" />
              {copy.back}
            </Link>
          </div>

          <article className={styles.detailCard}>
            <div className={styles.meta}>
              <span className={styles.badge}>
                {getReminderCategoryLabel(reminder.category, locale)}
              </span>
              <span className={styles.date}>{formatDate(reminder.publishedDate, locale)}</span>
            </div>

            <h1 className={styles.cardTitle} style={{ fontSize: "clamp(1.4rem, 2.6vw, 2rem)" }}>
              {title}
            </h1>

            {description ? <p className={styles.excerpt}>{description}</p> : null}

            {reminder.arabicText ? (
              <div className={styles.detailArabic} lang="ar" dir="rtl">
                {reminder.arabicText}
              </div>
            ) : null}

            {locale !== "ur" && reminder.englishTranslation ? (
              <div className={styles.translationBlock}>
                <h2>{copy.english}</h2>
                <p>{reminder.englishTranslation}</p>
              </div>
            ) : null}

            {locale === "ur" && reminder.urduTranslation ? (
              <div className={styles.translationBlock}>
                <h2>{copy.urdu}</h2>
                <p className={styles.urduParagraph} lang="ur" dir="rtl">
                  {reminder.urduTranslation}
                </p>
              </div>
            ) : null}

            {reminder.sourceReference || reminder.authenticityGrade ? (
              <div className={styles.metaBox}>
                {reminder.sourceReference ? (
                  <span>
                    <strong>{copy.reference}:</strong> {reminder.sourceReference}
                  </span>
                ) : null}
                {reminder.authenticityGrade ? (
                  <span>
                    <strong>{copy.authenticity}:</strong> {reminder.authenticityGrade}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div className={styles.detailNav}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {prev ? (
                  <Link href={`${baseRoute}/${prev.slug}`} className={styles.navBtn}>
                    <ChevronLeft size={14} aria-hidden="true" />
                    {copy.prev}
                  </Link>
                ) : null}
                {next ? (
                  <Link href={`${baseRoute}/${next.slug}`} className={styles.navBtn}>
                    {copy.next}
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>

              {session?.user?.id ? (
                <BookmarkReminderButton
                  reminderId={reminder.id}
                  initialBookmarked={isBookmarked}
                  labelSave={copy.save}
                  labelSaved={copy.saved}
                  className={styles.navBtn}
                />
              ) : null}
            </div>
          </article>
        </div>
      </Container>
    </Section>
  );
}
