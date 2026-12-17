import type { Metadata } from "next";
import localFont from "next/font/local";
import { siteConfig } from "@/config/site";
import { AppProviders } from "@/providers/AppProviders";
import styles from "./layout.module.css";
import "./globals.css";

const poppins = localFont({
  src: [
    { path: "../../public/fonts/Poppins-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../public/fonts/Poppins-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../public/fonts/Poppins-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../../public/fonts/Poppins-Bold.ttf", weight: "700", style: "normal" },
    { path: "../../public/fonts/Poppins-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Shaykh Abu Ibrahim | Premium Islamic Learning Platform",
    template: "%s | Shaykh Abu Ibrahim",
  },
  metadataBase: new URL(siteConfig.url),
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  category: "education",
  icons: {
    icon: [
      { url: "/favicon-64x64.png", type: "image/png", sizes: "64x64" },
      { url: "/images/logo2.webp", type: "image/webp" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon-64x64.png"],
  },
  alternates: {
    canonical: "/",
    types: {
      "application/rdf+xml": "/ontology.owl",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: "Online Quran Classes with Shaykh Abu Ibrahim",
    description: siteConfig.description,
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} Islamic Academy`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Online Quran Classes with Shaykh Abu Ibrahim",
    description: siteConfig.description,
    images: [siteConfig.ogImage],
  },
};

const clientPreferenceSyncScript = `
(function(){
  try {
    var c = document.cookie || "";
    var lm = c.match(/(?:^|;\\s*)site_locale=(en|ur|ar)(?:;|$)/);
    var loc = lm ? lm[1] : "en";
    document.documentElement.lang = loc;
    document.documentElement.dir = (loc === "ur" || loc === "ar") ? "rtl" : "ltr";
    if (document.body) {
      document.body.dataset.locale = loc;
    }
    var tm = c.match(/(?:^|;\\s*)site_theme=(light|dark)(?:;|$)/);
    if (tm) {
      document.documentElement.setAttribute("data-theme", tm[1]);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: siteConfig.name,
    alternateName: "Shaykh Abu Ibrahim Islamic Academy",
    url: siteConfig.url,
    logo: `${siteConfig.url}/images/logo-transparent.webp`,
    image: `${siteConfig.url}${siteConfig.ogImage}`,
    description: siteConfig.description,
    sameAs: Object.values(siteConfig.socials),
  };

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: siteConfig.url,
    description: siteConfig.description,
    inLanguage: "en",
    publisher: {
      "@type": "EducationalOrganization",
      name: siteConfig.name,
      logo: `${siteConfig.url}/images/logo2.webp`,
    },
  };

  return (
    <html
      lang="en"
      dir="ltr"
      data-theme="light"
      className={poppins.variable}
      suppressHydrationWarning
    >
      <body
        className={styles.body}
        data-locale="en"
        suppressHydrationWarning
      >
        <script dangerouslySetInnerHTML={{ __html: clientPreferenceSyncScript }} />
        <AppProviders>{children}</AppProviders>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd),
          }}
        />
      </body>
    </html>
  );
}
