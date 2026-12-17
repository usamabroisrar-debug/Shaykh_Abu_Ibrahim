import { DailySlider } from "./DailySlider";
import type { SiteLocale } from "@/lib/locale";
import { getActiveDailyGuidanceSlides } from "@/services/slider/daily-slider.service";

export async function DailySliderSection({ locale = "en" }: { locale?: SiteLocale }) {
  const slides = await getActiveDailyGuidanceSlides();
  return <DailySlider slides={slides} locale={locale} />;
}
