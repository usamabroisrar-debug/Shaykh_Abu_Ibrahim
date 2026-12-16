import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/public/PageHero/PageHero";
import { Card, Container, Section } from "@/components/shared";
import {
  hasArabicScript,
  resolveLocalizedInlineText,
  resolveLocalizedRichText,
} from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import { getPublishedBlogs, type PublicBlogPost } from "@/services/blog/blog.service";
import styles from "./BlogPage.module.css";

import { PERMANENT_BLOG_CATEGORIES } from "@/data/blogs";

const blogPageCopy = {
  en: {
    eyebrow: "Articles",
    title: "Scholarly Islamic Articles & Educational Guidance",
    description:
      "Read bilingual Urdu and English articles across Islamic Fiqh, Hadith, Seerah, Arabic and Urdu literature, and Islamic reformative guidance.",
    readArticle: "Read Article",
  },
  ur: {
    eyebrow: "مضامین",
    title: "علمی اسلامی مضامین اور تعلیمی رہنمائی",
    description:
      "اسلامی فقہ، حدیث، سیرت، عربی و اردو ادب اور اصلاحی موضوعات پر اردو اور انگریزی مضامین پڑھیں۔",
    readArticle: "مضمون پڑھیں",
  },
  ar: {
    eyebrow: "المقالات",
    title: "مقالات إسلامية علمية وتوجيه تربوي",
    description:
      "اقرأ مقالات في الفقه والحديث والسيرة والأدب العربي والأردي والتوجيه التربوي.",
    readArticle: "اقرأ المقال",
  },
} as const;

function postMatchesLang(post: PublicBlogPost, lang?: string) {
  if (!lang || (lang !== "en" && lang !== "ur")) {
    return true;
  }

  if (lang === "ur") {
    if (post.primaryLanguage === "ur") return true;
    if (typeof post.title === "object" && post.title?.ur?.trim()) return true;
    const enFallback =
      typeof post.title === "string" ? post.title : post.title?.en || "";
    return hasArabicScript(enFallback);
  }

  if (post.primaryLanguage === "en") return true;
  if (typeof post.title === "object" && post.title?.en?.trim()) {
    return !hasArabicScript(post.title.en);
  }
  return typeof post.title === "string" && !hasArabicScript(post.title);
}

function getCategoryLabel(categoryName: string, locale: SiteLocale) {
  const found = PERMANENT_BLOG_CATEGORIES.find(
    (item) =>
      item.value.toLowerCase() === categoryName.toLowerCase() ||
      item.slug.toLowerCase() === categoryName.toLowerCase()
  );
  if (!found) {
    return categoryName;
  }
  return locale === "ur"
    ? found.label.ur
    : locale === "ar"
      ? found.label.ar
      : found.label.en;
}

function buildFilterHref(lang?: string, category?: string) {
  const params = new URLSearchParams();
  if (lang === "en" || lang === "ur") {
    params.set("lang", lang);
  }
  if (category) {
    params.set("category", category);
  }
  const qs = params.toString();
  return qs ? `/blog?${qs}` : "/blog";
}

export async function BlogPage({
  locale = "en",
  lang,
  category,
}: {
  locale?: SiteLocale;
  lang?: string;
  category?: string;
}) {
  const copy = blogPageCopy[locale] ?? blogPageCopy.en;
  const allBlogs = await getPublishedBlogs();
  const normalizedLang = lang === "ur" || lang === "en" ? lang : undefined;
  const normalizedCategory = category?.trim() || undefined;

  const filteredBlogs = allBlogs.filter((post) => {
    if (!postMatchesLang(post, normalizedLang)) {
      return false;
    }
    if (normalizedCategory) {
      return (
        post.categorySlug === normalizedCategory ||
        post.category.toLowerCase() === normalizedCategory.toLowerCase()
      );
    }
    return true;
  });

  const displayLocale: SiteLocale =
    normalizedLang === "ur" ? "ur" : normalizedLang === "en" ? "en" : locale;

  return (
    <>
      <PageHero
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      <Section>
        <Container>
          <div className={styles.filtersBar}>
            <div className={styles.filterGroup} role="navigation" aria-label="Language filter">
              <Link
                href={buildFilterHref(undefined, normalizedCategory)}
                className={`${styles.filterPill} ${!normalizedLang ? styles.filterPillActive : ""}`}
              >
                {locale === "ur" ? "تمام مضامین" : locale === "ar" ? "جميع المقالات" : "All Articles"}
              </Link>
              <Link
                href={buildFilterHref("en", normalizedCategory)}
                className={`${styles.filterPill} ${normalizedLang === "en" ? styles.filterPillActive : ""}`}
              >
                English
              </Link>
              <Link
                href={buildFilterHref("ur", normalizedCategory)}
                className={`${styles.filterPill} ${normalizedLang === "ur" ? styles.filterPillActive : ""}`}
              >
                اردو (Urdu)
              </Link>
            </div>

            <div className={styles.filterGroup} role="navigation" aria-label="Category filter">
              <Link
                href={buildFilterHref(normalizedLang, undefined)}
                className={`${styles.filterPill} ${!normalizedCategory ? styles.filterPillActive : ""}`}
              >
                {locale === "ur" ? "تمام زمرے" : locale === "ar" ? "كل التصنيفات" : "All Categories"}
              </Link>
              {PERMANENT_BLOG_CATEGORIES.map((item) => {
                const isActive =
                  normalizedCategory === item.slug ||
                  normalizedCategory?.toLowerCase() === item.value.toLowerCase();
                return (
                  <Link
                    key={item.slug}
                    href={buildFilterHref(normalizedLang, item.slug)}
                    className={`${styles.filterPill} ${isActive ? styles.filterPillActive : ""}`}
                  >
                    {locale === "ur"
                      ? item.label.ur
                      : locale === "ar"
                        ? item.label.ar
                        : item.label.en}
                  </Link>
                );
              })}
            </div>
          </div>

          {filteredBlogs.length > 0 ? (
            <div className={styles.grid}>
              {filteredBlogs.map((post) => {
                const localizedTitle = resolveLocalizedInlineText(
                  post.title,
                  displayLocale
                );
                const localizedExcerpt = resolveLocalizedRichText(
                  post.excerpt,
                  displayLocale
                );
                const isRtlCard =
                  displayLocale === "ur" ||
                  displayLocale === "ar" ||
                  post.primaryLanguage === "ur" ||
                  hasArabicScript(localizedTitle);

                return (
                  <Card
                    key={post.id}
                    className={styles.card}
                  >
                    <div dir={isRtlCard ? "rtl" : "ltr"}>
                      {post.featuredImage ? (
                        <div className={styles.cardImageWrap}>
                          <Image
                            src={post.featuredImage}
                            alt={localizedTitle}
                            fill
                            unoptimized
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className={styles.cardImage}
                          />
                        </div>
                      ) : null}
                      <span className={styles.category}>
                        {getCategoryLabel(post.category, displayLocale)}
                      </span>
                      <h2 className={isRtlCard ? styles.urduText : undefined}>
                        {localizedTitle}
                      </h2>
                      <p className={isRtlCard ? styles.urduText : undefined}>
                        {localizedExcerpt}
                      </p>
                      <div className={styles.meta}>
                        <span>{post.publishedAt}</span>
                        <span>{post.readingTime}</span>
                      </div>
                      <Link href={`/blog/${post.slug}`} className={styles.link}>
                        {copy.readArticle}
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyState}>
              {locale === "ur"
                ? "اس زمرے یا زبان میں فی الحال کوئی مضمون موجود نہیں ہے۔"
                : "No published articles match this filter yet."}
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}
