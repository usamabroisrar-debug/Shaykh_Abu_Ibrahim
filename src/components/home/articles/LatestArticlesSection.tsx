import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button, Container, Section, SectionTitle } from "@/components/shared";
import { hasArabicScript } from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import {
  getPublishedBlogs,
  type PublicBlogPost,
} from "@/services/blog/blog.service";
import {
  resolveCmsText,
  type HomepageSectionConfig,
} from "@/services/settings/homepage-cms.service";
import styles from "./LatestArticlesSection.module.css";

const categoryImageMap: Record<string, string> = {
  "Islamic Fiqh & Sharia Rulings": "/images/courses/fiqh.webp",
  "Hadith & Sciences of Hadith": "/images/courses/hadith-studies.webp",
  "Seerah & Authentic Islamic History": "/images/courses/tafseer-course.webp",
  "Arabic & Urdu Literature": "/images/courses/qaida.webp",
  "Islamic Reformative & Educational Articles":
    "/images/courses/quran-translation.webp",
  Quran: "/images/courses/quran-translation.webp",
  Tajweed: "/images/courses/tajweed-master.webp",
  Parenting: "/images/courses/qaida.webp",
  Spirituality: "/images/courses/tafseer-course.webp",
  "Study Habits": "/images/courses/hadith-studies.webp",
};

function hasUrdu(post: PublicBlogPost): boolean {
  if (post.primaryLanguage === "ur") {
    return true;
  }
  if (typeof post.title === "object" && post.title !== null) {
    return Boolean(post.title.ur?.trim());
  }
  return hasArabicScript(String(post.title || ""));
}

function hasEnglish(post: PublicBlogPost): boolean {
  if (post.primaryLanguage === "ur" || post.primaryLanguage === "ar") {
    return false;
  }
  if (typeof post.title === "object" && post.title !== null) {
    const enTitle = post.title.en?.trim() || "";
    return Boolean(enTitle) && !hasArabicScript(enTitle);
  }
  const raw = String(post.title || "").trim();
  return Boolean(raw) && !hasArabicScript(raw);
}

function hasArabic(post: PublicBlogPost): boolean {
  if (post.primaryLanguage === "ar") {
    return true;
  }
  if (typeof post.title === "object" && post.title !== null) {
    return Boolean(post.title.ar?.trim());
  }
  return false;
}

function pickStrictField(
  value: PublicBlogPost["title"] | PublicBlogPost["excerpt"],
  locale: SiteLocale
): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (value && typeof value === "object") {
    return (value[locale] || "").trim();
  }
  return "";
}

const copyByLocale: Record<
  SiteLocale,
  {
    eyebrow: string;
    title: string;
    description: string;
    empty: string;
    allLabel: string;
    allHref: string;
    readMore: string;
    isRtl: boolean;
  }
> = {
  en: {
    eyebrow: "Latest Publications",
    title: "Latest English Articles",
    description:
      "Authentic Islamic knowledge, Fiqh rulings, Hadith, Seerah, and educational guidance in English.",
    empty:
      "No English articles are published yet. Publish English articles from the Admin Dashboard.",
    allLabel: "All English Articles",
    allHref: "/blog?lang=en",
    readMore: "Read Article",
    isRtl: false,
  },
  ur: {
    eyebrow: "تازہ ترین اشاعت",
    title: "تازہ ترین اردو مضامین",
    description:
      "اسلامی فقہ، حدیث، سیرت اور اصلاحی و تعلیمی موضوعات پر مستند اردو مضامین۔",
    empty:
      "ابھی کوئی اردو مضمون شائع نہیں ہوا۔ ایڈمن ڈیش بورڈ سے اردو مضامین شائع کریں۔",
    allLabel: "تمام اردو مضامین",
    allHref: "/blog?lang=ur",
    readMore: "مزید پڑھیں",
    isRtl: true,
  },
  ar: {
    eyebrow: "أحدث المقالات",
    title: "أحدث المقالات العربية",
    description:
      "مقالات إسلامية موثوقة في الفقه والحديث والسيرة والأدب العربي.",
    empty: "لا توجد مقالات عربية منشورة حالياً. يمكنك إضافتها من لوحة الإدارة.",
    allLabel: "عرض المقالات",
    allHref: "/blog",
    readMore: "اقرأ المزيد",
    isRtl: true,
  },
};

export async function LatestArticlesSection({
  locale = "en",
  maxItems = 3,
  sectionConfig,
}: {
  locale?: SiteLocale;
  maxItems?: number;
  sectionConfig?: HomepageSectionConfig;
}) {
  const blogs = await getPublishedBlogs();
  const copy = copyByLocale[locale] ?? copyByLocale.en;
  const limit = sectionConfig?.maxItems || maxItems || 3;
  const title = resolveCmsText(sectionConfig?.heading, locale, copy.title);
  const description = resolveCmsText(sectionConfig?.description, locale, copy.description);
  const allLabel = resolveCmsText(sectionConfig?.ctaLabel, locale, copy.allLabel);
  const allHref = sectionConfig?.ctaHref || copy.allHref;

  const filteredPosts = blogs
    .filter((post) => {
      if (locale === "ur") return hasUrdu(post);
      if (locale === "ar") return hasArabic(post);
      return hasEnglish(post);
    })
    .slice(0, limit);

  return (
    <Section variant="white">
      <Container className={styles.section}>
        <div
          className={`${styles.group} ${locale === "ur" ? styles.urduGroup : ""}`}
          dir={copy.isRtl ? "rtl" : "ltr"}
        >
          <div className={styles.groupHeader}>
            <SectionTitle
              eyebrow={copy.eyebrow}
              title={title}
              description={description}
              align="left"
            />
            <Button href={allHref} variant="secondary">
              {allLabel}
              <ArrowRight size={16} />
            </Button>
          </div>

          {filteredPosts.length > 0 ? (
            <div className={styles.grid}>
              {filteredPosts.map((post) => {
                const title =
                  pickStrictField(post.title, locale) ||
                  (typeof post.title === "string" ? post.title : "");
                const excerpt =
                  pickStrictField(post.excerpt, locale) ||
                  (typeof post.excerpt === "string" ? post.excerpt : "");
                const image =
                  post.featuredImage ||
                  categoryImageMap[post.category] ||
                  "/images/courses/hadith-studies.webp";

                return (
                  <article key={post.id} className={styles.card}>
                    <div className={styles.imageWrap}>
                      <Image
                        src={image}
                        alt={title}
                        width={600}
                        height={360}
                        unoptimized={Boolean(post.featuredImage)}
                        sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 980px) 48vw, 360px"
                        className={styles.image}
                      />
                    </div>
                    <div className={styles.body}>
                      <div className={styles.meta}>
                        <span className={styles.category}>{post.category}</span>
                        <time dateTime={post.publishedAt}>
                          {post.publishedAt}
                        </time>
                      </div>
                      <h3
                        className={`${styles.title} ${locale === "ur" ? styles.urduText : ""}`}
                      >
                        {title}
                      </h3>
                      <p
                        className={`${styles.excerpt} ${locale === "ur" ? styles.urduText : ""}`}
                      >
                        {excerpt}
                      </p>
                      <Link
                        href={`/blog/${post.slug}`}
                        className={styles.readMore}
                        aria-label={`${copy.readMore}: ${title}`}
                      >
                        <span>{copy.readMore}</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyCard}>{copy.empty}</div>
          )}
        </div>
      </Container>
    </Section>
  );
}
