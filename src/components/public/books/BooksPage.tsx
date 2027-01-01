import Image from "next/image";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Card, Container, Section } from "@/components/shared";
import { PageHero } from "@/components/public/PageHero/PageHero";
import {
  BOOK_EDITION_LABELS,
  PUBLIC_BOOK_CATEGORY_ORDER,
  mergeBookCategoryOptions,
  normalizeBookEditionLang,
  resolveBookEditionForLanguage,
  type BookEditionLang,
} from "@/data/books";
import { resolveLocalizedInlineText, resolveLocalizedRichText } from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import { getPublicBooks, getPublicBooksFiltered } from "@/services/book/book.service";
import { BookShareButton } from "./BookShareButton";
import styles from "./BooksPage.module.css";

export async function BooksPage({
  locale = "en",
  searchParams,
}: {
  locale?: SiteLocale;
  searchParams?: { category?: string; q?: string; lang?: string };
}) {
  const category = typeof searchParams?.category === "string" ? searchParams.category : "";
  const query = typeof searchParams?.q === "string" ? searchParams.q : "";
  const selectedLangParam = typeof searchParams?.lang === "string" ? searchParams.lang : "";
  const filterLang = normalizeBookEditionLang(selectedLangParam);
  const [books, allPublishedBooks] = await Promise.all([
    getPublicBooksFiltered({ category, query, language: filterLang || undefined }),
    getPublicBooks(),
  ]);
  const categoryOptions = mergeBookCategoryOptions(
    PUBLIC_BOOK_CATEGORY_ORDER,
    allPublishedBooks.map((item) => item.category)
  );

  const copy = {
    en: {
      eyebrow: "Books",
      title: "Islamic Library & Study Companions",
      description:
        "Browse published academy books, workbooks, and verified study companions across Quran, Aqidah, Fiqh, and character.",
      all: "All",
      searchPlaceholder: "Search title, author, or topic...",
      filterBtn: "Search",
      clearBtn: "Clear",
      preview: "Details",
      readPdf: "Read PDF",
      download: "Download",
      pages: "pages",
      by: "Author",
      empty:
        "No published books are available yet. Approved books and study resources will appear here once published.",
    },
    ur: {
      eyebrow: "کتب",
      title: "اسلامی لائبریری اور مطالعہ کتب",
      description:
        "قرآن، عقیدہ، فقہ اور اخلاق پر مشتمل اکیڈمی کی شائع شدہ کتب اور ورک بکس دیکھیں۔",
      all: "تمام",
      searchPlaceholder: "کتاب، مصنف یا موضوع تلاش کریں...",
      filterBtn: "تلاش",
      clearBtn: "صاف کریں",
      preview: "تفصیلات",
      readPdf: "پی ڈی ایف پڑھیں",
      download: "ڈاؤن لوڈ",
      pages: "صفحات",
      by: "مصنف",
      empty: "ابھی کوئی شائع شدہ کتاب دستیاب نہیں۔ منظوری کے بعد کتب یہاں ظاہر ہوں گی۔",
    },
    ar: {
      eyebrow: "الكتب",
      title: "المكتبة الإسلامية وموارد الدراسة",
      description:
        "تصفح الكتب المنشورة ودفاتر العمل والمراجع التعليمية المعتمدة في القرآن والعقيدة والفقه والأخلاق.",
      all: "الكل",
      searchPlaceholder: "ابحث بالعنوان أو المؤلف أو الموضوع...",
      filterBtn: "بحث",
      clearBtn: "مسح",
      preview: "التفاصيل",
      readPdf: "قراءة PDF",
      download: "تنزيل",
      pages: "صفحة",
      by: "المؤلف",
      empty: "لا توجد كتب منشورة حالياً. ستظهر الكتب المعتمدة هنا بعد نشرها.",
    },
  }[locale];

  const baseRoute = locale === "en" ? "/books" : `/locale/${locale}/books`;
  const allLangLabel =
    locale === "ur" ? "تمام زبانیں" : locale === "ar" ? "جميع اللغات" : "All Languages";

  function buildUrl(nextCat: string, nextLang: string = filterLang || "") {
    const sp = new URLSearchParams();
    if (nextCat) sp.set("category", nextCat);
    if (nextLang) sp.set("lang", nextLang);
    if (query) sp.set("q", query);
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
                href={buildUrl("")}
                className={`${styles.pill} ${!category ? styles.pillActive : ""}`}
              >
                {copy.all}
              </Link>
              {categoryOptions.map((cat) => (
                <Link
                  key={cat}
                  href={buildUrl(cat)}
                  className={`${styles.pill} ${
                    category.toLowerCase() === cat.toLowerCase() ? styles.pillActive : ""
                  }`}
                >
                  {cat}
                </Link>
              ))}
            </div>

            <div className={styles.filterPills} aria-label="Filter by book language">
              <Link
                href={buildUrl(category, "")}
                className={`${styles.pill} ${!filterLang ? styles.pillActive : ""}`}
              >
                {allLangLabel}
              </Link>
              {(["ur", "en", "ar"] as BookEditionLang[]).map((langCode) => (
                <Link
                  key={langCode}
                  href={buildUrl(category, langCode)}
                  className={`${styles.pill} ${
                    filterLang === langCode ? styles.pillActive : ""
                  }`}
                >
                  {BOOK_EDITION_LABELS[langCode]}
                </Link>
              ))}
            </div>

            <form action={baseRoute} method="get" className={styles.searchForm}>
              {category ? <input type="hidden" name="category" value={category} /> : null}
              {filterLang ? <input type="hidden" name="lang" value={filterLang} /> : null}
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder={copy.searchPlaceholder}
                className={styles.searchInput}
                aria-label={copy.searchPlaceholder}
              />
              <button type="submit" className={styles.searchBtn}>
                {copy.filterBtn}
              </button>
              {category || query || filterLang ? (
                <Link href={baseRoute} className={styles.clearBtn}>
                  {copy.clearBtn}
                </Link>
              ) : null}
            </form>
          </div>

          {books.length ? (
            <div className={styles.grid} data-count={Math.min(books.length, 4)}>
              {books.map((book, idx) => {
                const { activeEdition, activeLanguage, isExactMatch, availableLanguages } =
                  resolveBookEditionForLanguage(book, filterLang || locale);
                const localizedTitle =
                  activeEdition?.title || resolveLocalizedInlineText(book.title, locale);
                const localizedSummary =
                  activeEdition?.description || resolveLocalizedRichText(book.summary, locale);
                const effectiveCover = activeEdition?.coverUrl || book.coverUrl || null;
                const effectivePdf = activeEdition?.pdfUrl || book.fileUrl || null;
                const detailHref = activeLanguage
                  ? `/books/${book.slug}?lang=${activeLanguage}`
                  : `/books/${book.slug}`;
                const localizedCategory =
                  resolveLocalizedInlineText(book.category, locale) || book.category;
                return (
                <Card key={book.id} className={styles.card}>
                  <div className={styles.coverFrame}>
                    {effectiveCover && !effectiveCover.toLowerCase().endsWith(".pdf") ? (
                      <Image
                        src={effectiveCover}
                        alt={localizedTitle}
                        width={450}
                        height={600}
                        priority={idx < 4}
                        sizes="(max-width: 767px) calc(100vw - 64px), (max-width: 1099px) 44vw, 24vw"
                        className={styles.coverImage}
                      />
                    ) : effectiveCover ? (
                      <span
                        className={styles.coverBg}
                        style={{ backgroundImage: `url("${effectiveCover}")` }}
                        aria-hidden="true"
                      />
                    ) : (
                      <div className={styles.coverFallback} aria-hidden="true">
                        <span className={styles.coverFallbackRule} />
                        <BookOpen size={28} strokeWidth={1.6} />
                        <span className={styles.coverFallbackCat}>{localizedCategory}</span>
                        <strong className={styles.coverFallbackTitle}>{localizedTitle}</strong>
                      </div>
                    )}
                  </div>

                  <div className={styles.content}>
                    <div className={styles.badgesRow}>
                      <span className={styles.category}>
                        {localizedCategory}
                      </span>
                      {availableLanguages.length ? (
                        <span className={styles.langPill}>
                          {availableLanguages.map((l) => BOOK_EDITION_LABELS[l]).join(" · ")}
                        </span>
                      ) : book.language ? (
                        <span className={styles.langPill}>{book.language}</span>
                      ) : null}
                    </div>
                    <h2>{localizedTitle}</h2>
                    {book.author ? (
                      <p className={styles.authorLine}>
                        {copy.by}: {book.author}
                      </p>
                    ) : null}
                    {!isExactMatch && activeLanguage ? (
                      <p className={styles.authorLine}>
                        Available in: {BOOK_EDITION_LABELS[activeLanguage]}
                      </p>
                    ) : null}
                    <p>{localizedSummary}</p>
                    <div className={styles.meta}>
                      <span>{resolveLocalizedInlineText(book.format, locale)}</span>
                      <span>
                        {activeEdition?.pages || book.pages} {copy.pages}
                      </span>
                    </div>
                    <div className={styles.actions}>
                      <Link href={detailHref} className={styles.link}>
                        {copy.preview}
                      </Link>
                      {effectivePdf ? (
                        <>
                          <a
                            href={effectivePdf}
                            className={styles.link}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {copy.readPdf}
                          </a>
                          <a href={effectivePdf} className={styles.downloadLink} download>
                            {copy.download}
                          </a>
                        </>
                      ) : null}
                      <BookShareButton
                        slug={activeLanguage ? `${book.slug}?lang=${activeLanguage}` : book.slug}
                        title={localizedTitle}
                        author={book.author}
                        coverUrl={effectiveCover}
                      />
                    </div>
                  </div>
                </Card>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyState}>{copy.empty}</div>
          )}
        </Container>
      </Section>
    </>
  );
}
