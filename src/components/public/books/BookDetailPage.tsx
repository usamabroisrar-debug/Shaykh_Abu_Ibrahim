import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Container, Section, SectionTitle } from "@/components/shared";
import {
  BOOK_EDITION_LABELS,
  resolveBookEditionForLanguage,
} from "@/data/books";
import { resolveLocalizedInlineText, resolveLocalizedRichText } from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import { getPublicBookBySlug, getPublicBooks } from "@/services/book/book.service";
import { BookShareButton } from "./BookShareButton";
import styles from "./BookDetailPage.module.css";

type BookDetailPageProps = {
  slug: string;
  locale?: SiteLocale;
  lang?: string;
};

export async function BookDetailPage({ slug, locale = "en", lang }: BookDetailPageProps) {
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    notFound();
  }

  const { activeEdition, activeLanguage, isExactMatch, availableLanguages } =
    resolveBookEditionForLanguage(book, lang || locale);
  const effectiveTitle = activeEdition?.title || resolveLocalizedInlineText(book.title, locale);
  const effectiveSummary =
    activeEdition?.description || resolveLocalizedRichText(book.summary, locale);
  const effectiveCover = activeEdition?.coverUrl || book.coverUrl || null;
  const effectivePdf = activeEdition?.pdfUrl || book.fileUrl || null;
  const effectivePages = activeEdition?.pages || book.pages;

  const relatedBooks = (await getPublicBooks())
    .filter((item) => item.slug !== book.slug)
    .slice(0, 3);

  const copy = {
    en: {
      valueEyebrow: "Study Value",
      valueTitle: "How this resource supports the learning journey",
      valueDescription:
        "Library resources are selected to reinforce live classes, revision habits, and practical understanding.",
      practicalUse: "Practical use",
      practicalText:
        "This material supports structured learning and can be used alongside live classes or revision routines.",
      classroomAlignment: "Classroom alignment",
      classroomText:
        "The academy library connects directly with teaching pathways, student practice, and guided review.",
      download: "Open Book",
      relatedEyebrow: "More Resources",
      relatedTitle: "Explore related books",
      relatedDescription: "Continue browsing materials that complement the wider academy experience.",
      relatedCta: "View details",
      pages: "pages",
    },
    ur: {
      valueEyebrow: "مطالعہ کی اہمیت",
      valueTitle: "یہ وسیلہ تعلیمی سفر میں کیسے مدد دیتا ہے",
      valueDescription:
        "لائبریری وسائل live classes، دہرائی، اور عملی سمجھ کو مضبوط کرنے کے لیے منتخب کیے جاتے ہیں۔",
      practicalUse: "عملی استعمال",
      practicalText:
        "یہ مواد منظم تعلیم، live classes، اور revision routine کے ساتھ استعمال کے لیے ہے۔",
      classroomAlignment: "کلاس سے مطابقت",
      classroomText:
        "اکیڈمی لائبریری تدریسی راستوں، طلبہ کی مشق، اور رہنمائی کے ساتھ دہرائی سے جڑی ہوئی ہے۔",
      download: "کتاب کھولیں",
      relatedEyebrow: "مزید وسائل",
      relatedTitle: "متعلقہ کتب دیکھیں",
      relatedDescription: "ایسا مزید مواد دیکھیں جو اکیڈمی کے مجموعی تعلیمی تجربے کو مکمل کرتا ہے۔",
      relatedCta: "تفصیل دیکھیں",
      pages: "صفحات",
    },
    ar: {
      valueEyebrow: "قيمة دراسية",
      valueTitle: "كيف يدعم هذا المورد رحلة التعلم",
      valueDescription:
        "تختار الأكاديمية موارد المكتبة لتعزيز الدروس المباشرة والمراجعة والفهم العملي.",
      practicalUse: "استخدام عملي",
      practicalText:
        "هذه المادة تدعم التعلم المنظم ويمكن استخدامها مع الدروس المباشرة وروتين المراجعة.",
      classroomAlignment: "ارتباط بالفصل",
      classroomText:
        "ترتبط مكتبة الأكاديمية بمسارات التدريس وتدريب الطلاب والمراجعة الموجهة.",
      download: "فتح الكتاب",
      relatedEyebrow: "موارد إضافية",
      relatedTitle: "استكشف كتبًا ذات صلة",
      relatedDescription: "واصل تصفح المواد التي تكمل تجربة الأكاديمية.",
      relatedCta: "عرض التفاصيل",
      pages: "صفحة",
    },
  }[locale];

  return (
    <>
      <Section className={styles.hero}>
        <Container className={styles.heroGrid}>
          <div>
            <Badge variant="gold">
              {resolveLocalizedInlineText(book.category, locale) || book.category}
            </Badge>
            <h1>{effectiveTitle}</h1>
            {book.author ? <p>Author: {book.author}</p> : null}
            {activeEdition?.translator ? <p>Translator: {activeEdition.translator}</p> : null}
            {!isExactMatch && activeLanguage ? (
              <p>Showing available edition: {BOOK_EDITION_LABELS[activeLanguage]}</p>
            ) : null}
            <p>{effectiveSummary}</p>
            {availableLanguages.length > 1 ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "14px" }}>
                {availableLanguages.map((code) => (
                  <Link
                    key={code}
                    href={`/books/${book.slug}?lang=${code}`}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "999px",
                      background: activeLanguage === code ? "#064e3b" : "#ffffff",
                      color: activeLanguage === code ? "#ffffff" : "#064e3b",
                      border: "1px solid #064e3b",
                      fontWeight: 700,
                      textDecoration: "none",
                      fontSize: "0.85rem",
                    }}
                  >
                    {BOOK_EDITION_LABELS[code]}
                  </Link>
                ))}
              </div>
            ) : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
              {effectivePdf ? (
                <>
                  <a
                    href={effectivePdf}
                    className={styles.downloadButton}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {copy.download}
                  </a>
                  <a href={effectivePdf} className={styles.downloadButton} download>
                    Download PDF
                  </a>
                </>
              ) : null}
              <BookShareButton
                slug={activeLanguage ? `${book.slug}?lang=${activeLanguage}` : book.slug}
                title={effectiveTitle}
                author={book.author}
                coverUrl={effectiveCover}
              />
            </div>
          </div>

          <div className={styles.panel}>
            {effectiveCover && !effectiveCover.toLowerCase().endsWith(".pdf") ? (
              <div className={styles.coverFrame}>
                <Image
                  src={effectiveCover}
                  alt={effectiveTitle}
                  width={540}
                  height={720}
                  priority
                  sizes="(max-width: 768px) calc(100vw - 64px), 380px"
                  className={styles.cover}
                  style={{ objectFit: "contain" }}
                />
              </div>
            ) : effectiveCover ? (
              <span
                className={styles.cover}
                style={{ backgroundImage: `url("${effectiveCover}")` }}
                aria-hidden="true"
              />
            ) : null}
            <strong>{resolveLocalizedInlineText(book.format, locale)}</strong>
            <span>
              {effectivePages} {copy.pages}
            </span>
            <p>{resolveLocalizedRichText(book.featuredNote, locale)}</p>
          </div>
        </Container>
      </Section>

      <Section variant="white">
        <Container>
          <SectionTitle
            eyebrow={copy.valueEyebrow}
            title={copy.valueTitle}
            description={copy.valueDescription}
          />
          <div className={styles.featureBlock}>
            <div className={styles.featureCard}>
              <h3>{copy.practicalUse}</h3>
              <p>{copy.practicalText}</p>
            </div>
            <div className={styles.featureCard}>
              <h3>{copy.classroomAlignment}</h3>
              <p>{copy.classroomText}</p>
            </div>
          </div>
        </Container>
      </Section>

      <Section>
        <Container>
          <SectionTitle
            eyebrow={copy.relatedEyebrow}
            title={copy.relatedTitle}
            description={copy.relatedDescription}
          />
          <div className={styles.relatedGrid}>
            {relatedBooks.map((item) => (
              <div key={item.id} className={styles.relatedCard}>
                <h3>{resolveLocalizedInlineText(item.title, locale)}</h3>
                <p>{resolveLocalizedRichText(item.summary, locale)}</p>
                <Link href={`/books/${item.slug}`}>{copy.relatedCta}</Link>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
