"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, BookOpen, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Container } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import type { DailyReminderRecord } from "@/services/reminder/daily-reminder.service";
import styles from "./DailyReminderWidget.module.css";

type Props = {
  reminders: DailyReminderRecord[];
  locale: SiteLocale;
  isAuthenticated: boolean;
  initialBookmarkedIds: string[];
};

const categoryNames: Record<DailyReminderRecord["category"], Record<SiteLocale, string>> = {
  QURAN: { en: "Quran", ur: "قرآن", ar: "القرآن" },
  HADITH: { en: "Hadith", ur: "حدیث", ar: "الحديث" },
  FIQH: { en: "Fiqh", ur: "فقہ", ar: "الفقه" },
  NASEEHAH: { en: "Naseehah", ur: "نصیحت", ar: "نصيحة" },
  QUOTE: { en: "Quotes", ur: "اقوال", ar: "أقوال" },
};

const uiCopy: Record<
  SiteLocale,
  {
    eyebrow: string;
    readToday: string;
    browseArchive: string;
    reference: string;
    authenticity: string;
    previous: string;
    next: string;
    fullPage: string;
    save: string;
    saved: string;
    emptyTitle: string;
    emptyDesc: string;
  }
> = {
  en: {
    eyebrow: "Daily Islamic Reminder",
    readToday: "Read Today's Reminder",
    browseArchive: "Daily Reminders Archive",
    reference: "Reference",
    authenticity: "Authenticity",
    previous: "Previous",
    next: "Next",
    fullPage: "Open Full Page",
    save: "Save",
    saved: "Saved",
    emptyTitle: "Daily Islamic Reminders Archive",
    emptyDesc:
      "Verified daily Quranic reflections, Hadith, Fiqh insights, and Naseehah are preserved permanently in our archive.",
  },
  ur: {
    eyebrow: "آج کی اسلامی یاددہانی",
    readToday: "آج کی یاددہانی پڑھیں",
    browseArchive: "مکمل آرکائیو دیکھیں",
    reference: "حوالہ",
    authenticity: "سند / درجہ",
    previous: "پچھلا",
    next: "اگلا",
    fullPage: "مکمل صفحہ کھولیں",
    save: "محفوظ کریں",
    saved: "محفوظ شدہ",
    emptyTitle: "روزانہ اسلامی یاددہانیوں کا آرکائیو",
    emptyDesc: "مستند قرآنی آیات، احادیث، فقہی نکات اور نصیحتیں مستقل طور پر محفوظ کی جاتی ہیں۔",
  },
  ar: {
    eyebrow: "التذكير الإسلامي اليومي",
    readToday: "اقرأ تذكير اليوم",
    browseArchive: "أرشيف التذكيرات اليومية",
    reference: "المرجع",
    authenticity: "الدرجة",
    previous: "السابق",
    next: "التالي",
    fullPage: "فتح الصفحة الكاملة",
    save: "حفظ",
    saved: "محفوظ",
    emptyTitle: "أرشيف التذكيرات الإسلامية اليومية",
    emptyDesc: "يتم حفظ الآيات والأحاديث والفوائد الفقهية والنصائح الموثقة بشكل دائم.",
  },
};

function formatReminderDate(iso: string, locale: SiteLocale) {
  try {
    return new Intl.DateTimeFormat(
      locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-SA" : "en-US",
      { dateStyle: "medium" }
    ).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function getLocalizedTitle(item: DailyReminderRecord, locale: SiteLocale) {
  if (locale === "en") return item.title;
  return item.localeContent?.title?.[locale]?.trim() || item.title;
}

function getLocalizedTranslation(item: DailyReminderRecord, locale: SiteLocale) {
  if (locale === "ur") {
    return item.urduTranslation || item.localeContent?.shortDescription?.ur || item.shortDescription;
  }
  if (locale === "ar") {
    return item.localeContent?.shortDescription?.ar || item.shortDescription;
  }
  return item.englishTranslation || item.shortDescription;
}

export function DailyReminderWidget({
  reminders,
  locale,
  isAuthenticated,
  initialBookmarkedIds,
}: Props) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(initialBookmarkedIds);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const copy = uiCopy[locale];

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (reminders.length === 0) {
    return (
      <section className={styles.section} aria-label={copy.eyebrow}>
        <Container>
          <div className={styles.card}>
            <div>
              <div className={styles.metaRow}>
                <span className={styles.eyebrow}>
                  <BookOpen size={13} aria-hidden="true" />
                  {copy.eyebrow}
                </span>
              </div>
              <h2 className={styles.title}>{copy.emptyTitle}</h2>
              <p className={styles.translationSnippet}>{copy.emptyDesc}</p>
            </div>
            <div className={styles.actions}>
              <Link href="/daily-reminders" className={styles.archiveLink}>
                <span>{copy.browseArchive}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  const current = reminders[index] || reminders[0];
  const title = getLocalizedTitle(current, locale);
  const translation = getLocalizedTranslation(current, locale);
  const isBookmarked = bookmarkedIds.includes(current.id);

  async function handleToggleBookmark() {
    if (!isAuthenticated || bookmarkBusy) return;
    setBookmarkBusy(true);
    try {
      const res = await fetch(`/api/reminders/${current.id}/bookmark`, {
        method: "POST",
      });
      if (res.ok) {
        const data = (await res.json()) as { bookmarked: boolean };
        setBookmarkedIds((prev) =>
          data.bookmarked
            ? Array.from(new Set([...prev, current.id]))
            : prev.filter((id) => id !== current.id)
        );
      }
    } finally {
      setBookmarkBusy(false);
    }
  }

  return (
    <section className={styles.section} aria-label={copy.eyebrow}>
      <Container>
        <article className={styles.card}>
          <div>
            <div className={styles.metaRow}>
              <span className={styles.eyebrow}>
                <BookOpen size={13} aria-hidden="true" />
                {copy.eyebrow}
              </span>
              <span className={styles.categoryPill}>{categoryNames[current.category][locale]}</span>
              <span className={styles.dateText}>
                {formatReminderDate(current.publishedDate, locale)}
              </span>
            </div>

            <h2 className={styles.title}>{title}</h2>

            {current.arabicText ? (
              <p className={styles.arabicSnippet} lang="ar" dir="rtl">
                {current.arabicText}
              </p>
            ) : null}

            {translation ? <p className={styles.translationSnippet}>{translation}</p> : null}

            {current.sourceReference ? (
              <p className={styles.reference}>
                {copy.reference}: {current.sourceReference}
              </p>
            ) : null}
          </div>

          <div className={styles.actions}>
            <button type="button" className={styles.primaryBtn} onClick={() => setOpen(true)}>
              <span>{copy.readToday}</span>
            </button>
            <Link href="/daily-reminders" className={styles.archiveLink}>
              <span>{copy.browseArchive}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>
      </Container>

      {open ? (
        <div className={styles.modalBackdrop} onClick={() => setOpen(false)}>
          <div
            className={styles.modalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-reminder-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalTop}>
              <div>
                <div className={styles.metaRow}>
                  <span className={styles.categoryPill}>
                    {categoryNames[current.category][locale]}
                  </span>
                  <span className={styles.dateText}>
                    {formatReminderDate(current.publishedDate, locale)}
                  </span>
                </div>
                <h3 id="daily-reminder-modal-title" className={styles.title}>
                  {title}
                </h3>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setOpen(false)}
                aria-label="Close reminder"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {current.arabicText ? (
              <div className={styles.arabicBox} lang="ar" dir="rtl">
                {current.arabicText}
              </div>
            ) : null}

            {translation ? <p className={styles.bodyText}>{translation}</p> : null}

            {current.sourceReference || current.authenticityGrade ? (
              <div className={styles.metaBox}>
                {current.sourceReference ? (
                  <span>
                    <strong>{copy.reference}:</strong> {current.sourceReference}
                  </span>
                ) : null}
                {current.authenticityGrade ? (
                  <span>
                    <strong>{copy.authenticity}:</strong> {current.authenticityGrade}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div className={styles.modalFooter}>
              <div className={styles.navGroup}>
                {reminders.length > 1 ? (
                  <>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      disabled={index >= reminders.length - 1}
                      onClick={() => setIndex((i) => Math.min(reminders.length - 1, i + 1))}
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                      {copy.previous}
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      disabled={index <= 0}
                      onClick={() => setIndex((i) => Math.max(0, i - 1))}
                    >
                      {copy.next}
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </>
                ) : null}
                {isAuthenticated ? (
                  <button
                    type="button"
                    className={styles.iconBtn}
                    disabled={bookmarkBusy}
                    onClick={handleToggleBookmark}
                  >
                    <Bookmark
                      size={14}
                      aria-hidden="true"
                      fill={isBookmarked ? "currentColor" : "none"}
                    />
                    {isBookmarked ? copy.saved : copy.save}
                  </button>
                ) : null}
              </div>

              <div className={styles.navGroup}>
                <Link href={`/daily-reminders/${current.slug}`} className={styles.iconBtn}>
                  {copy.fullPage}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
