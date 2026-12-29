import type { Metadata } from "next";
import { BookDetailPage } from "@/components/public/books/BookDetailPage";
import { siteConfig } from "@/config/site";
import { resolveLocalizedInlineText, resolveLocalizedRichText } from "@/lib/content-localization";
import { buildMetadata } from "@/lib/metadata";
import { getPublicBookBySlug } from "@/services/book/book.service";

export const revalidate = 300;

export async function generateMetadata(
  props: PageProps<"/books/[slug]">
): Promise<Metadata> {
  const { slug } = await props.params;
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    return buildMetadata({
      title: "Book Not Found",
      description: "This study resource could not be found.",
      path: `/books/${slug}`,
    });
  }

  const bookTitle = resolveLocalizedInlineText(book.title, "en");
  const rawSummary = resolveLocalizedRichText(book.summary, "en").replace(/\s+/g, " ").trim();
  const shortSummary = rawSummary.length > 160 ? `${rawSummary.slice(0, 157)}...` : rawSummary;
  const description = book.author?.trim()
    ? `By ${book.author.trim()} — ${shortSummary}`
    : shortSummary;
  const hasImageCover = Boolean(book.coverUrl && !book.coverUrl.toLowerCase().endsWith(".pdf"));

  return buildMetadata({
    title: bookTitle,
    description,
    path: `/books/${book.slug}`,
    image: hasImageCover ? book.coverUrl! : siteConfig.ogImage,
    imageWidth: hasImageCover ? 800 : 1200,
    imageHeight: hasImageCover ? 1067 : 630,
    imageAlt: hasImageCover ? `${bookTitle} cover` : bookTitle,
    keywords: [bookTitle, book.category, "Islamic study resources"],
  });
}

export default async function BookDetailRoute(
  props: PageProps<"/books/[slug]">
) {
  const { slug } = await props.params;
  return <BookDetailPage slug={slug} />;
}
