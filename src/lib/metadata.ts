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
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  languages?: Record<string, string>;
  noIndex?: boolean;
  follow?: boolean;
};

export function toAbsoluteSiteUrl(value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${siteConfig.url}${normalizedPath}`;
}

const ogLocaleMap: Record<SiteLocale, string> = {
  en: "en_US",
  ur: "ur_PK",
  ar: "ar_SA",
};

function buildDefaultLanguages(canonical: string): Record<string, string> | undefined {
  const nonLocalizedPrefixes = [
    "/admin",
    "/admin-verify",
    "/student",
    "/teacher",
    "/login",
    "/register",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/live-class",
    "/certificates",
    "/search",
    "/api",
  ];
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
  imageWidth = 1200,
  imageHeight = 630,
  imageAlt,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
  languages,
  noIndex = false,
  follow,
}: MetadataInput): Metadata {
  const canonical = path === "/" ? "/" : `/${path.replace(/^\/+/, "")}`;
  const resolvedLanguages = noIndex ? undefined : (languages ?? buildDefaultLanguages(canonical));
  const shouldFollow = follow ?? !noIndex;
  const resolvedImage = toAbsoluteSiteUrl(image || siteConfig.ogImage);
  const resolvedAlt = imageAlt || title;

  return {
    title,
    description,
    keywords,
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: shouldFollow,
            googleBot: {
              index: false,
              follow: shouldFollow,
            },
          },
        }
      : {}),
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
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
      ...(type === "article" && authors ? { authors } : {}),
      images: [
        {
          url: resolvedImage,
          width: imageWidth,
          height: imageHeight,
          alt: resolvedAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [resolvedImage],
    },
  };
}
