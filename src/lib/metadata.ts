import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

type MetadataInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
  authors?: string[];
  languages?: Record<string, string>;
};

export function buildMetadata({
  title,
  description,
  path,
  keywords = siteConfig.keywords,
  image = siteConfig.ogImage,
  type = "website",
  publishedTime,
  authors,
  languages,
}: MetadataInput): Metadata {
  const canonical = path === "/" ? "/" : `/${path.replace(/^\/+/, "")}`;

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical,
      ...(languages ? { languages } : {}),
    },
    openGraph: {
      type,
      locale: siteConfig.locale,
      url: `${siteConfig.url}${canonical === "/" ? "" : canonical}`,
      siteName: siteConfig.name,
      title,
      description,
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && authors ? { authors } : {}),
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
