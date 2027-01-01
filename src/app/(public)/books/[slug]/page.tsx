import type { Metadata } from "next";
import { BookDetailPage } from "@/components/public/books/BookDetailPage";
import { siteConfig } from "@/config/site";
import { resolveBookEditionForLanguage } from "@/data/books";
import { resolveLocalizedInlineText, resolveLocalizedRichText } from "@/lib/content-localization";
import { buildMetadata } from "@/lib/metadata";
import { getPublicBookBySlug } from "@/services/book/book.service";

export const revalidate = 300;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { lang } = await searchParams;
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    return buildMetadata({
      title: "Book Not Found",
      description: "This study resource could not be found.",
      path: `/books/${slug}`,
    });
  }

  const { activeEdition, activeLanguage } = resolveBookEditionForLanguage(book, lang);
  const bookTitle = activeEdition?.title || resolveLocalizedInlineText(book.title, "en");
  const rawSummary = (
    activeEdition?.description || resolveLocalizedRichText(book.summary, "en")
  )
    .replace(/\s+/g, " ")
    .trim();
  const shortSummary = rawSummary.length > 160 ? `${rawSummary.slice(0, 157)}...` : rawSummary;
  const description = book.author?.trim()
    ? `By ${book.author.trim()} — ${shortSummary}`
    : shortSummary;
  const effectiveCover = activeEdition?.coverUrl || book.coverUrl || null;
  const hasImageCover = Boolean(effectiveCover && !effectiveCover.toLowerCase().endsWith(".pdf"));
  const editionPath = activeLanguage ? `/books/${book.slug}?lang=${activeLanguage}` : `/books/${book.slug}`;

  return buildMetadata({
    title: bookTitle,
    description,
    path: editionPath,
    image: hasImageCover ? effectiveCover! : siteConfig.ogImage,
    imageWidth: hasImageCover ? 800 : 1200,
    imageHeight: hasImageCover ? 1067 : 630,
    imageAlt: hasImageCover ? `${bookTitle} cover` : bookTitle,
    keywords: [bookTitle, book.category, "Islamic study resources"],
  });
}

export default async function BookDetailRoute({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { slug } = await params;
  const { lang } = await searchParams;
  return <BookDetailPage slug={slug} lang={lang} />;
}
