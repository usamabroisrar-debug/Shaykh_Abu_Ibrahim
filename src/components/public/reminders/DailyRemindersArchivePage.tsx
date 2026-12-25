import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Section } from "@/components/shared";
import { PageHero } from "@/components/public/PageHero/PageHero";
import type { SiteLocale } from "@/lib/locale";
import {
  getPublishedRemindersArchive,
  getReminderCategoryLabel,
  getReminderLocalizedDescription,
  getReminderLocalizedTitle,
  REMINDER_CATEGORIES,
} from "@/services/reminder/daily-reminder.service";
import styles from "./Reminders.module.css";

type Props = {
  locale?: SiteLocale;
  searchParams?: {
    category?: string;
    q?: string;
    date?: string;
    page?: string;
  };
};

function formatDate(iso: string, locale: SiteLocale) {
  try {
    return new Intl.DateTimeFormat(
      locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-SA" : "en-US",
      { dateStyle: "medium" }
    ).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export async function DailyRemindersArchivePage({ locale = "en", searchParams }: Props) {
  const category = typeof searchParams?.category === "string" ? searchParams.category : "";
  const query = typeof searchParams?.q === "string" ? searchParams.q : "";
  const date = typeof searchParams?.date === "string" ? searchParams.date : "";
  const page = Math.max(1, Number(searchParams?.page || 1) || 1);

  const archive = await getPublishedRemindersArchive({
    category,
    query,
    date,
    page,
    pageSize: 12,
  });

  const copy = {
    en: {
      eyebrow: "Permanent Archive",
      title: "Daily Islamic Reminders",
      description:
        "Browse our permanent archive of published Quranic reflections, Hadith, Fiqh insights, Naseehah, and scholarly quotes.",
      all: "All",
      searchPlaceholder: "Search title, text, or reference...",
      filterBtn: "Filter",
      readMore: "Read Reminder",
      reference: "Reference",
      empty: "No published reminders match this filter yet.",
      prev: "Previous",
      next: "Next",
      pageLabel: `Page ${archive.page} of ${archive.totalPages}`,
    },
    ur: {
      eyebrow: "مستقل آرکائیو",
      title: "روزانہ اسلامی یاددہانیاں",
      description:
        "قرآنی آیات، احادیثِ مبارکہ، فقہی نکات، نصیحتیں اور مستند اقوال کا مکمل مستقل آرکائیو۔",
      all: "تمام",
      searchPlaceholder: "عنوان، متن یا حوالہ تلاش کریں...",
      filterBtn: "تلاش",
      readMore: "مکمل پڑھیں",
      reference: "حوالہ",
      empty: "اس فلٹر کے مطابق ابھی کوئی شائع شدہ یاددہانی موجود نہیں۔",
      prev: "پچھلا صفحہ",
      next: "اگلا صفحہ",
      pageLabel: `صفحہ ${archive.page} از ${archive.totalPages}`,
    },
    ar: {
      eyebrow: "الأرشيف الدائم",
      title: "التذكيرات الإسلامية اليومية",
      description:
        "تصفح الأرشيف الدائم للتأملات القرآنية والأحاديث والفوائد الفقهية والنصائح والأقوال الموثقة.",
      all: "الكل",
      searchPlaceholder: "ابحث في العنوان أو النص أو المرجع...",
      filterBtn: "بحث",
      readMore: "اقرأ التذكير",
      reference: "المرجع",
      empty: "لا توجد تذكيرات منشورة مطابقة لهذا البحث حالياً.",
      prev: "السابق",
      next: "التالي",
      pageLabel: `صفحة ${archive.page} من ${archive.totalPages}`,
    },
  }[locale];

  const baseRoute = locale === "en" ? "/daily-reminders" : `/locale/${locale}/daily-reminders`;

  function buildUrl(nextParams: Record<string, string | number | undefined>) {
    const sp = new URLSearchParams();
    const c = nextParams.category ?? category;
    const q = nextParams.q ?? query;
    const d = nextParams.date ?? date;
    const p = nextParams.page ?? 1;
    if (c) sp.set("category", String(c));
    if (q) sp.set("q", String(q));
    if (d) sp.set("date", String(d));
    if (Number(p) > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${baseRoute}?${qs}` : baseRoute;
  }

  return (
    <>
      <PageHero eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />

      <Section variant="white">
        <Container>
          <div className={styles.controls}>
            <div className={styles.filterPills}>
              <Link
                href={buildUrl({ category: "", page: 1 })}
                className={`${styles.pill} ${!category ? styles.pillActive : ""}`}
              >
                {copy.all}
              </Link>
              {REMINDER_CATEGORIES.map((item) => (
                <Link
                  key={item.value}
                  href={buildUrl({ category: item.value, page: 1 })}
                  className={`${styles.pill} ${
                    category.toUpperCase() === item.value ? styles.pillActive : ""
                  }`}
                >
                  {item.label[locale]}
                </Link>
              ))}
            </div>

            <form action={baseRoute} method="get" className={styles.searchForm}>
              {category ? <input type="hidden" name="category" value={category} /> : null}
              <input
                type="date"
                name="date"
                defaultValue={date}
                className={styles.input}
                aria-label="Filter by date"
              />
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder={copy.searchPlaceholder}
                className={styles.input}
              />
              <button type="submit" className={styles.searchBtn}>
                {copy.filterBtn}
              </button>
            </form>
          </div>

          {archive.items.length ? (
            <>
              <div className={styles.grid}>
                {archive.items.map((item) => {
                  const title = getReminderLocalizedTitle(item, locale);
                  const desc =
                    locale === "ur"
                      ? item.urduTranslation || getReminderLocalizedDescription(item, locale)
                      : locale === "ar"
                        ? getReminderLocalizedDescription(item, locale)
                        : item.englishTranslation || getReminderLocalizedDescription(item, locale);
                  const detailHref = `${baseRoute}/${item.slug}`;

                  return (
                    <article key={item.id} className={styles.card}>
                      <div className={styles.meta}>
                        <span className={styles.badge}>
                          {getReminderCategoryLabel(item.category, locale)}
                        </span>
                        <span className={styles.date}>
                          {formatDate(item.publishedDate, locale)}
                        </span>
                      </div>

                      <h2 className={styles.cardTitle}>{title}</h2>

                      {item.arabicText ? (
                        <p className={styles.arabic} lang="ar" dir="rtl">
                          {item.arabicText}
                        </p>
                      ) : null}

                      {desc ? <p className={styles.excerpt}>{desc}</p> : null}

                      {item.sourceReference ? (
                        <p className={styles.reference}>
                          {copy.reference}: {item.sourceReference}
                        </p>
                      ) : null}

                      <div className={styles.cardFooter}>
                        <Link
                          href={detailHref}
                          className={styles.readLink}
                          aria-label={`${copy.readMore}: ${title}`}
                        >
                          <span>{copy.readMore}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              {archive.totalPages > 1 ? (
                <div className={styles.pagination}>
                  {archive.page > 1 ? (
                    <Link
                      href={buildUrl({ page: archive.page - 1 })}
                      className={styles.navBtn}
                    >
                      {copy.prev}
                    </Link>
                  ) : null}
                  <span className={styles.date}>{copy.pageLabel}</span>
                  {archive.page < archive.totalPages ? (
                    <Link
                      href={buildUrl({ page: archive.page + 1 })}
                      className={styles.navBtn}
                    >
                      {copy.next}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <div className={styles.empty}>{copy.empty}</div>
          )}
        </Container>
      </Section>
    </>
  );
}
