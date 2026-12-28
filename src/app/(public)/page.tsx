import type { Metadata } from "next";
import { Hero } from "@/components/home/hero/Hero";
import { TrustStrip } from "@/components/home/trustStrip/TrustStrip";
import { DailyReminderSection } from "@/components/home/dailyReminder/DailyReminderSection";
import { DailySliderSection } from "@/components/home/dailySlider/DailySliderSection";
import { CoursesSection } from "@/components/home/courses/CoursesSection";
import { LearningApproach } from "@/components/home/learningApproach/LearningApproach";
import { LatestArticlesSection } from "@/components/home/articles/LatestArticlesSection";
import { AskQuestionSection } from "@/components/home/askQuestion/AskQuestionSection";
import { siteConfig } from "@/config/site";
import type { SiteLocale } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";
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
  const settings = await getSiteSettings();
  const sections = settings.homepageSections;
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />
      <Hero locale={locale} />
      <TrustStrip locale={locale} />
      <DailyReminderSection locale={locale} />
      {sections.showSlider ? <DailySliderSection locale={locale} /> : null}
      {sections.showCourses ? <CoursesSection locale={locale} /> : null}
      <LearningApproach locale={locale} />
      {sections.showArticles ? <LatestArticlesSection locale={locale} /> : null}
      {sections.showAskQuestion ? <AskQuestionSection locale={locale} /> : null}
    </>
  );
}

export default function HomePage() {
  return <HomePageContent locale="en" />;
}
