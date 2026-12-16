import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/AdSlot";
import { ArticleShareBar } from "@/components/public/blog/ArticleShareBar";
import { siteConfig } from "@/config/site";
import { PERMANENT_BLOG_CATEGORIES } from "@/data/blogs";
import {
  hasArabicScript,
  resolveLocalizedInlineText,
  resolveLocalizedParagraphs,
  resolveLocalizedRichText,
} from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import {
  getPublishedBlogBySlug,
  getRelatedBlogs,
} from "@/services/blog/blog.service";
import styles from "./BlogDetailPage.module.css";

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

function splitParagraphs(content: string) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length > 1) {
    return blocks;
  }

  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function BlogDetailPage({
  slug,
  locale = "en",
}: {
  slug: string;
  locale?: SiteLocale;
}) {
  const post = await getPublishedBlogBySlug(slug);

  if (!post) {
    notFound();
  }

  const related = await getRelatedBlogs(post, 3);
  const effectiveLocale: SiteLocale =
    locale === "en" && post.primaryLanguage === "ur" ? "ur" : locale;
  const readArticleLabel =
    effectiveLocale === "ur"
      ? "مضمون پڑھیں"
      : effectiveLocale === "ar"
        ? "اقرأ المقال"
        : "Read Article";

  const localizedTitle = resolveLocalizedInlineText(post.title, effectiveLocale);
  const localizedExcerpt = resolveLocalizedRichText(post.excerpt, effectiveLocale);
  const paragraphs = resolveLocalizedParagraphs(post.content, effectiveLocale);
  const categoryLabel = getCategoryLabel(post.category, effectiveLocale);
  const isRtlArticle =
    effectiveLocale === "ur" ||
    effectiveLocale === "ar" ||
    post.primaryLanguage === "ur" ||
    hasArabicScript(localizedTitle);

  const safeParagraphs =
    paragraphs.length > 0 ? paragraphs : splitParagraphs(localizedExcerpt);
  const splitIndex = Math.max(1, Math.ceil(safeParagraphs.length / 2));
  const firstHalf = safeParagraphs.slice(0, splitIndex);
  const secondHalf = safeParagraphs.slice(splitIndex);

  const canonicalUrl = `${siteConfig.url}/blog/${post.slug}`;
  const hasSidebarAd = Boolean(
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() &&
      process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR?.trim()
  );

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: localizedTitle,
    description: localizedExcerpt,
    datePublished: new Date(post.publishedAt).toISOString(),
    inLanguage: isRtlArticle
      ? effectiveLocale === "ar"
        ? "ar"
        : "ur"
      : "en",
    articleSection: post.category,
    author: {
      "@type": "Person",
      name: post.author,
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    ...(post.featuredImage ? { image: [post.featuredImage] } : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteConfig.url,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Articles",
        item: `${siteConfig.url}/blog`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: categoryLabel,
        item: `${siteConfig.url}/blog?category=${encodeURIComponent(post.categorySlug || post.category)}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: localizedTitle,
        item: canonicalUrl,
      },
    ],
  };

  return (
    <div
      dir={isRtlArticle ? "rtl" : "ltr"}
      className={isRtlArticle ? styles.urduArticle : undefined}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <section className={`section ${styles.hero}`}>
        <div className="container">
          <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
            <Link href="/">
              {effectiveLocale === "ur" ? "ہوم" : "Home"}
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/blog">
              {effectiveLocale === "ur" ? "مضامین" : "Articles"}
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/blog?category=${encodeURIComponent(post.categorySlug || post.category)}`}
            >
              {categoryLabel}
            </Link>
            <span aria-hidden="true">/</span>
            <span>{localizedTitle}</span>
          </nav>

          <div className={styles.heroInner}>
            <span className="eyebrow">{categoryLabel}</span>
            <h1>{localizedTitle}</h1>
            <p>{localizedExcerpt}</p>
            <div className={styles.meta}>
              <span>{post.author}</span>
              <span>{post.publishedAt}</span>
              <span>{post.readingTime}</span>
            </div>
          </div>

          {post.featuredImage ? (
            <div className={styles.featuredImageWrap}>
              <Image
                src={post.featuredImage}
                alt={localizedTitle}
                fill
                unoptimized
                priority
                sizes="(max-width: 900px) 100vw, 820px"
                className={styles.featuredImage}
              />
            </div>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div
            className={`${styles.articleLayout} ${hasSidebarAd ? styles.articleLayoutWithSidebar : ""}`}
          >
            <div className={styles.articleColumn}>
              <article className={styles.bodyCard}>
                {firstHalf.map((paragraph, index) => (
                  <p key={`p-first-${index}`}>{paragraph}</p>
                ))}

                <AdSlot placement="in-article" />

                {secondHalf.map((paragraph, index) => (
                  <p key={`p-second-${index}`}>{paragraph}</p>
                ))}

                <div className={styles.tags}>
                  {post.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </article>

              <div className={styles.shareSection}>
                <ArticleShareBar
                  title={localizedTitle}
                  url={canonicalUrl}
                  locale={effectiveLocale}
                />
              </div>

              <AdSlot placement="after-article" />
            </div>

            {hasSidebarAd ? (
              <div className={styles.sidebarColumn}>
                <AdSlot placement="sidebar" />
              </div>
            ) : null}
          </div>

          {related.length > 0 ? (
            <div className={styles.relatedSection}>
              <h2 className={styles.relatedHeading}>
                {effectiveLocale === "ur"
                  ? "متعلقہ مضامین"
                  : effectiveLocale === "ar"
                    ? "مقالات ذات صلة"
                    : "Related Articles"}
              </h2>
              <div className={styles.relatedGrid}>
                {related.map((item) => {
                  const relatedTitle = resolveLocalizedInlineText(
                    item.title,
                    effectiveLocale
                  );
                  const relatedExcerpt = resolveLocalizedRichText(
                    item.excerpt,
                    effectiveLocale
                  );
                  return (
                    <article key={item.id} className={styles.relatedCard}>
                      <span className="eyebrow">
                        {getCategoryLabel(item.category, effectiveLocale)}
                      </span>
                      <h3 className="mt-4">{relatedTitle}</h3>
                      <p>{relatedExcerpt}</p>
                      <Link href={`/blog/${item.slug}`}>
                        {readArticleLabel}
                      </Link>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
