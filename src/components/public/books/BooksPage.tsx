import Image from "next/image";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Card, Container, Section } from "@/components/shared";
import { PageHero } from "@/components/public/PageHero/PageHero";
import {
  PUBLIC_BOOK_CATEGORY_ORDER,
  mergeBookCategoryOptions,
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
  searchParams?: { category?: string; q?: string };
}) {
  const category = typeof searchParams?.category === "string" ? searchParams.category : "";
  const query = typeof searchParams?.q === "string" ? searchParams.q : "";
  const [books, allPublishedBooks] = await Promise.all([
    getPublicBooksFiltered({ category, query }),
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

  function buildUrl(nextCat: string) {
    const sp = new URLSearchParams();
    if (nextCat) sp.set("category", nextCat);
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

            <form action={baseRoute} method="get" className={styles.searchForm}>
              {category ? <input type="hidden" name="category" value={category} /> : null}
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
              {category || query ? (
                <Link href={baseRoute} className={styles.clearBtn}>
                  {copy.clearBtn}
                </Link>
              ) : null}
            </form>
          </div>

          {books.length ? (
            <div className={styles.grid} data-count={Math.min(books.length, 4)}>
              {books.map((book, idx) => {
                const localizedTitle = resolveLocalizedInlineText(book.title, locale);
                const localizedCategory =
                  resolveLocalizedInlineText(book.category, locale) || book.category;
                return (
                <Card key={book.id} className={styles.card}>
                  <div className={styles.coverFrame}>
                    {book.coverUrl && !book.coverUrl.toLowerCase().endsWith(".pdf") ? (
                      <Image
                        src={book.coverUrl}
                        alt={localizedTitle}
                        width={450}
                        height={600}
                        priority={idx < 4}
                        sizes="(max-width: 767px) calc(100vw - 64px), (max-width: 1099px) 44vw, 24vw"
                        className={styles.coverImage}
                      />
                    ) : book.coverUrl ? (
                      <span
                        className={styles.coverBg}
                        style={{ backgroundImage: `url("${book.coverUrl}")` }}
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
                        {resolveLocalizedInlineText(book.category, locale) || book.category}
                      </span>
                      {book.language ? (
                        <span className={styles.langPill}>{book.language}</span>
                      ) : null}
                    </div>
                    <h2>{resolveLocalizedInlineText(book.title, locale)}</h2>
                    {book.author ? (
                      <p className={styles.authorLine}>
                        {copy.by}: {book.author}
                      </p>
                    ) : null}
                    <p>{resolveLocalizedRichText(book.summary, locale)}</p>
                    <div className={styles.meta}>
                      <span>{resolveLocalizedInlineText(book.format, locale)}</span>
                      <span>
                        {book.pages} {copy.pages}
                      </span>
                    </div>
                    <div className={styles.actions}>
                      <Link href={`/books/${book.slug}`} className={styles.link}>
                        {copy.preview}
                      </Link>
                      {book.fileUrl ? (
                        <>
                          <a
                            href={book.fileUrl}
                            className={styles.link}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {copy.readPdf}
                          </a>
                          <a href={book.fileUrl} className={styles.downloadLink} download>
                            {copy.download}
                          </a>
                        </>
                      ) : null}
                      <BookShareButton
                        slug={book.slug}
                        title={localizedTitle}
                        author={book.author}
                        coverUrl={book.coverUrl}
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
