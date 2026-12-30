import type { Metadata } from "next";
import { Hero } from "@/components/home/hero/Hero";
import { TrustStrip } from "@/components/home/trustStrip/TrustStrip";
import { AboutSection } from "@/components/home/about/AboutSection";
import { BooksShowcaseSection } from "@/components/home/books/BooksShowcaseSection";
import { DailyReminderSection } from "@/components/home/dailyReminder/DailyReminderSection";
import { DailySliderSection } from "@/components/home/dailySlider/DailySliderSection";
import { CoursesSection } from "@/components/home/courses/CoursesSection";
import { LearningApproach } from "@/components/home/learningApproach/LearningApproach";
import { LatestArticlesSection } from "@/components/home/articles/LatestArticlesSection";
import { AskQuestionSection } from "@/components/home/askQuestion/AskQuestionSection";
import { siteConfig } from "@/config/site";
import type { SiteLocale } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";
import { getPublishedHomepageCms } from "@/services/settings/homepage-cms.service";
import { getSiteSettings } from "@/services/settings/site-settings.service";

export const revalidate = 300;

export const metadata: Metadata = {
  ...buildMetadata({
    title: "Online Quran Academy | Learn Quran, Tajweed, Hadith & Fiqh",
    description:
      "Learn Quran online with live Tajweed, Qaida, Nazra, Hifz, Tafseer, Hadith, Fiqh, and Arabic classes guided by Shaykh Abu Ibrahim Islamic Academy.",
    path: "/",
    keywords: [
      "Online Quran Academy",
      "Learn Quran Online",
      "Online Tajweed Classes",
      "Hifz ul Quran Online",
      "Quran Tafseer Course",
      "Learn Hadith Online",
      "Learn Fiqh Online",
      "Shaykh Abu Ibrahim",
    ],
  }),
  title: {
    absolute: "Online Quran Academy | Learn Quran, Tajweed, Hadith & Fiqh",
  },
};

export async function HomePageContent({
  locale = "en",
}: {
  locale?: SiteLocale;
}) {
  const [settings, cms] = await Promise.all([
    getSiteSettings(),
    getPublishedHomepageCms(),
  ]);
  const legacySections = settings.homepageSections;
  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Online Quran Academy | Learn Quran, Tajweed, Hadith & Fiqh",
    url: `${siteConfig.url}${locale === "en" ? "" : `/locale/${locale}`}`,
    inLanguage: locale,
    isPartOf: {
      "@type": "WebSite",
      name: siteConfig.name,
      url: siteConfig.url,
    },
  };

  const orderedSections = [...cms.sections].sort((a, b) => a.order - b.order);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />
      {orderedSections.map((section) => {
        if (!section.enabled) return null;
        switch (section.key) {
          case "hero":
            return <Hero key={section.key} locale={locale} cmsHero={cms.hero} />;
          case "highlights":
            return (
              <TrustStrip
                key={section.key}
                locale={locale}
                highlights={cms.highlights}
              />
            );
          case "featuredCourses":
            return legacySections.showCourses ? (
              <CoursesSection
                key={section.key}
                locale={locale}
                featuredConfig={cms.featuredCourses}
                sectionConfig={section}
              />
            ) : null;
          case "about":
            return (
              <AboutSection
                key={section.key}
                locale={locale}
                about={cms.about}
                sectionHeading={section.heading}
                sectionDescription={section.description}
              />
            );
          case "methodology":
            return (
              <LearningApproach
                key={section.key}
                locale={locale}
                methodology={cms.methodology}
              />
            );
          case "books":
            return (
              <BooksShowcaseSection
                key={section.key}
                locale={locale}
                booksConfig={cms.books}
                sectionConfig={section}
              />
            );
          case "dailyReminder":
            return <DailyReminderSection key={section.key} locale={locale} />;
          case "dailySlider":
            return legacySections.showSlider ? (
              <DailySliderSection key={section.key} locale={locale} />
            ) : null;
          case "articles":
            return legacySections.showArticles ? (
              <LatestArticlesSection
                key={section.key}
                locale={locale}
                maxItems={cms.articles.maxItems}
                sectionConfig={section}
              />
            ) : null;
          case "askQuestion":
            return legacySections.showAskQuestion ? (
              <AskQuestionSection
                key={section.key}
                locale={locale}
                sectionConfig={section}
              />
            ) : null;
          default:
            return null;
        }
      })}
    </>
  );
}

export default function HomePage() {
  return <HomePageContent locale="en" />;
}
