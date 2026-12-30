import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { Button, Container, Section, SectionTitle } from "@/components/shared";
import { resolveLocalizedInlineText } from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import { getPublicBooks } from "@/services/book/book.service";
import {
  resolveCmsText,
  type HomepageCmsConfig,
  type HomepageSectionConfig,
} from "@/services/settings/homepage-cms.service";
import styles from "./BooksShowcaseSection.module.css";

type BooksShowcaseSectionProps = {
  locale: SiteLocale;
  booksConfig: HomepageCmsConfig["books"];
  sectionConfig?: HomepageSectionConfig;
};

const copyByLocale: Record<
  SiteLocale,
  {
    eyebrow: string;
    defaultHeading: string;
    defaultDesc: string;
    defaultCta: string;
    details: string;
    readPdf: string;
    by: string;
  }
> = {
  en: {
    eyebrow: "Library & Publications",
    defaultHeading: "Islamic Books & Study Resources",
    defaultDesc: "Authentic downloadable PDFs and study guides compiled for students and families.",
    defaultCta: "View All Books",
    details: "Details",
    readPdf: "Read PDF",
    by: "By",
  },
  ur: {
    eyebrow: "لائبریری اور تصانیف",
    defaultHeading: "اسلامی کتب اور مطالعہ کے وسائل",
    defaultDesc: "طلبہ اور خاندانوں کے لیے مرتب کردہ مستند پی ڈی ایف کتب اور تعلیمی رہنما۔",
    defaultCta: "تمام کتب دیکھیں",
    details: "تفصیل",
    readPdf: "پی ڈی ایف پڑھیں",
    by: "مصنف",
  },
  ar: {
    eyebrow: "المكتبة والإصدارات",
    defaultHeading: "الكتب الإسلامية ومصادر الدراسة",
    defaultDesc: "كتب ومذكرات دراسية موثوقة بصيغة PDF للطلاب والعائلات.",
    defaultCta: "عرض جميع الكتب",
    details: "التفاصيل",
    readPdf: "قراءة PDF",
    by: "تأليف",
  },
};

export async function BooksShowcaseSection({
  locale,
  booksConfig,
  sectionConfig,
}: BooksShowcaseSectionProps) {
  const allBooks = await getPublicBooks();
  if (!allBooks.length) {
    return null;
  }

  let selectedBooks = allBooks;
  if (booksConfig.mode === "selected" && booksConfig.selectedBookIds.length > 0) {
    const byId = new Map(allBooks.map((b) => [b.id, b]));
    const picked = booksConfig.selectedBookIds
      .map((id) => byId.get(id))
      .filter((b): b is NonNullable<typeof b> => Boolean(b));
    if (picked.length > 0) {
      selectedBooks = picked;
    }
  }

  const maxItems = sectionConfig?.maxItems || booksConfig.maxItems || 3;
  const visibleBooks = selectedBooks.slice(0, maxItems);
  const copy = copyByLocale[locale];
  const heading = resolveCmsText(sectionConfig?.heading, locale, copy.defaultHeading);
  const description = resolveCmsText(sectionConfig?.description, locale, copy.defaultDesc);
  const ctaLabel = resolveCmsText(sectionConfig?.ctaLabel, locale, copy.defaultCta);
  const ctaHref = sectionConfig?.ctaHref || "/books";

  return (
    <Section className={styles.section}>
      <Container>
        <div className={styles.header}>
          <SectionTitle
            eyebrow={copy.eyebrow}
            title={heading}
            description={description}
            align="left"
          />
          <Button href={ctaHref} variant="secondary">
            {ctaLabel}
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </div>

        <div className={styles.grid} data-count={Math.min(visibleBooks.length, 3)}>
          {visibleBooks.map((book) => {
            const title = resolveLocalizedInlineText(book.title, locale);
            const category = resolveLocalizedInlineText(book.category, locale) || book.category;
            return (
              <article key={book.id} className={styles.card}>
                <div className={styles.coverFrame}>
                  {book.coverUrl && !book.coverUrl.toLowerCase().endsWith(".pdf") ? (
                    <Image
                      src={book.coverUrl}
                      alt={title}
                      width={360}
                      height={480}
                      sizes="(max-width: 767px) calc(100vw - 64px), 260px"
                      className={styles.coverImage}
                    />
                  ) : (
                    <div className={styles.coverFallback} aria-hidden="true">
                      <BookOpen size={26} strokeWidth={1.6} />
                      <span>{category}</span>
                      <strong>{title}</strong>
                    </div>
                  )}
                </div>

                <div className={styles.body}>
                  <span className={styles.category}>{category}</span>
                  <h3 className={styles.title}>{title}</h3>
                  {book.author ? (
                    <p className={styles.author}>
                      {copy.by}: {book.author}
                    </p>
                  ) : null}

                  <div className={styles.actions}>
                    <Link href={`/books/${book.slug}`} className={styles.detailsLink}>
                      {copy.details}
                    </Link>
                    {book.fileUrl ? (
                      <a
                        href={book.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.readLink}
                      >
                        {copy.readPdf}
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Container>
    </Section>
  );
}
