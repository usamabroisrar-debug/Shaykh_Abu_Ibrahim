import { notFound } from "next/navigation";
import { BlogDetailPage } from "@/components/public/blog/BlogDetailPage";
import { siteConfig } from "@/config/site";
import {
  resolveLocalizedInlineText,
  resolveLocalizedRichText,
} from "@/lib/content-localization";
import { buildMetadata } from "@/lib/metadata";
import { getPublishedBlogBySlug } from "@/services/blog/blog.service";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedBlogBySlug(slug);

  if (!post) {
    return buildMetadata({
      title: "Article Not Found",
      description: "The requested article could not be found.",
      path: `/blog/${slug}`,
    });
  }

  const locale = post.primaryLanguage === "ur" ? "ur" : "en";
  const resolvedTitle =
    (post.seoTitle ? resolveLocalizedInlineText(post.seoTitle, locale) : "") ||
    resolveLocalizedInlineText(post.title, locale);
  const resolvedDescription =
    (post.seoDescription
      ? resolveLocalizedRichText(post.seoDescription, locale)
      : "") || resolveLocalizedRichText(post.excerpt, locale);

  return buildMetadata({
    title: resolvedTitle,
    description: resolvedDescription,
    path: `/blog/${post.slug}`,
    keywords: [post.category, ...post.tags],
    image: post.featuredImage || siteConfig.ogImage,
    type: "article",
    publishedTime: new Date(post.publishedAt).toISOString(),
    authors: [post.author],
    languages: {
      en: `${siteConfig.url}/blog/${post.slug}`,
      ur: `${siteConfig.url}/locale/ur/blog/${post.slug}`,
      ar: `${siteConfig.url}/locale/ar/blog/${post.slug}`,
      "x-default": `${siteConfig.url}/blog/${post.slug}`,
    },
  });
}

export default async function BlogDetailRoutePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedBlogBySlug(slug);

  if (!post) {
    notFound();
  }

  return <BlogDetailPage slug={slug} />;
}
