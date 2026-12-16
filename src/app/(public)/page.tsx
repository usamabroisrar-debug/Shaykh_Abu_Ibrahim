import { DailySliderSection } from "@/components/home/dailySlider/DailySliderSection";
import { Hero } from "@/components/home/hero/Hero";
import { CoursesSection } from "@/components/home/courses/CoursesSection";
import { LatestArticlesSection } from "@/components/home/articles/LatestArticlesSection";
import { AskQuestionSection } from "@/components/home/askQuestion/AskQuestionSection";
import type { SiteLocale } from "@/lib/locale";
import { getSiteSettings } from "@/services/settings/site-settings.service";

export const revalidate = 300;

export async function HomePageContent({
  locale = "en",
}: {
  locale?: SiteLocale;
}) {
  const settings = await getSiteSettings();
  const sections = settings.homepageSections;

  return (
    <>
      {sections.showSlider ? <DailySliderSection locale={locale} /> : null}
      <Hero locale={locale} />
      {sections.showCourses ? <CoursesSection locale={locale} /> : null}
      {sections.showArticles ? <LatestArticlesSection locale={locale} /> : null}
      {sections.showAskQuestion ? <AskQuestionSection locale={locale} /> : null}
    </>
  );
}

export default function HomePage() {
  return <HomePageContent locale="en" />;
}
