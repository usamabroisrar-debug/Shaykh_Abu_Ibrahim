import { BooksPage } from "@/components/public/books/BooksPage";
import { buildMetadata } from "@/lib/metadata";

export const revalidate = 300;

export const metadata = buildMetadata({
  title: "Books & Islamic Library",
  description:
    "Browse published academy books, workbooks, and Islamic study companions across Quran, Fiqh, Aqidah, and character.",
  path: "/books",
});

export default async function BooksRoute({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string; lang?: string }>;
}) {
  const resolved = await searchParams;
  return <BooksPage locale="en" searchParams={resolved} />;
}
