import { Hero } from "@/components/home/hero/Hero";
import { Statistics } from "@/components/home/statistics/Statistics";
import { CoursesSection } from "@/components/home/courses/CoursesSection";
import { WhyChooseUs } from "@/components/home/whyChooseUs/WhyChooseUs";
import { LearningJourney } from "@/components/home/learningJourney/LearningJourney";
import { PricingPlans } from "@/components/home/pricingPlans/PricingPlans";
import { FAQ } from "@/components/home/faq/FAQ";
import { CTA } from "@/components/home/cta/CTA";
import type { SiteLocale } from "@/lib/locale";

export const revalidate = 300;

export function HomePageContent({ locale = "en" }: { locale?: SiteLocale }) {
  return (
    <>
      <Hero locale={locale} />
      <Statistics locale={locale} />
      <CoursesSection locale={locale} />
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
