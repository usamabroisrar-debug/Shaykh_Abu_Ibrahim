import { DailySliderSection } from "@/components/home/dailySlider/DailySliderSection";
import { Hero } from "@/components/home/hero/Hero";
import { Statistics } from "@/components/home/statistics/Statistics";
import { CoursesSection } from "@/components/home/courses/CoursesSection";
import { LatestArticlesSection } from "@/components/home/articles/LatestArticlesSection";
import { AskQuestionSection } from "@/components/home/askQuestion/AskQuestionSection";
import { WhyChooseUs } from "@/components/home/whyChooseUs/WhyChooseUs";
import { LearningJourney } from "@/components/home/learningJourney/LearningJourney";
import { PricingPlans } from "@/components/home/pricingPlans/PricingPlans";
import { FAQ } from "@/components/home/faq/FAQ";
import { CTA } from "@/components/home/cta/CTA";
import type { SiteLocale } from "@/lib/locale";
import { getSiteSettings } from "@/services/settings/site-settings.service";

export const revalidate = 300;

export async function HomePageContent({ locale = "en" }: { locale?: SiteLocale }) {
  const settings = await getSiteSettings();
  const sections = settings.homepageSections;

  return (
    <>
      {sections.showSlider ? <DailySliderSection locale={locale} /> : null}
      <Hero locale={locale} />
      <Statistics locale={locale} />
      {sections.showCourses ? <CoursesSection locale={locale} /> : null}
      {sections.showArticles ? <LatestArticlesSection locale={locale} /> : null}
      {sections.showAskQuestion ? <AskQuestionSection locale={locale} /> : null}
      <WhyChooseUs locale={locale} />
      <LearningJourney locale={locale} />
      <PricingPlans locale={locale} />
      <FAQ locale={locale} />
      <CTA locale={locale} />
    </>
  );
}

export default function HomePage() {
  return <HomePageContent locale="en" />;
}
