import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import type { SiteLocale } from "@/lib/locale";

type MetadataInput = {
  title: string;
  description: string;
  path: string;
  locale?: SiteLocale;
  keywords?: string[];
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
  authors?: string[];
  languages?: Record<string, string>;
};

const ogLocaleMap: Record<SiteLocale, string> = {
  en: "en_US",
  ur: "ur_PK",
  ar: "ar_SA",
};

function buildDefaultLanguages(canonical: string): Record<string, string> | undefined {
  const nonLocalizedPrefixes = ["/admin", "/student", "/teacher", "/login", "/signup", "/forgot-password", "/reset-password", "/api"];
  if (nonLocalizedPrefixes.some((prefix) => canonical.startsWith(prefix))) {
    return undefined;
  }

  const basePath = canonical.replace(/^\/locale\/(en|ur|ar)(?=\/|$)/, "") || "/";
  const suffix = basePath === "/" ? "" : basePath;

  return {
    en: `${siteConfig.url}${suffix || "/"}`,
    ur: `${siteConfig.url}/locale/ur${suffix}`,
    ar: `${siteConfig.url}/locale/ar${suffix}`,
    "x-default": `${siteConfig.url}${suffix || "/"}`,
  };
}

export function buildMetadata({
  title,
  description,
  path,
  locale = "en",
  keywords = siteConfig.keywords,
  image = siteConfig.ogImage,
  type = "website",
  publishedTime,
  authors,
  languages,
}: MetadataInput): Metadata {
  const canonical = path === "/" ? "/" : `/${path.replace(/^\/+/, "")}`;
  const resolvedLanguages = languages ?? buildDefaultLanguages(canonical);

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical,
      ...(resolvedLanguages ? { languages: resolvedLanguages } : {}),
    },
    openGraph: {
      type,
      locale: ogLocaleMap[locale] ?? siteConfig.locale,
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
