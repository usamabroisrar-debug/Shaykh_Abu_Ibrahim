import { BlogPage } from "@/components/public/blog/BlogPage";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata({
  title: "Islamic Articles & Guidance",
  description:
    "Bilingual Urdu and English articles on Islamic Fiqh, Hadith, Seerah, Arabic and Urdu literature, and educational guidance.",
  path: "/blog",
});

export default async function BlogRoutePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; category?: string }>;
}) {
  const resolved = await searchParams;
  return (
    <BlogPage
      locale={resolved.lang === "ur" ? "ur" : "en"}
      lang={resolved.lang}
      category={resolved.category}
    />
  );
}
