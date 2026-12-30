import { Award, BookOpenCheck, Clock3, Globe2, GraduationCap, Users } from "lucide-react";
import { Container } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import {
  resolveCmsText,
  type HomepageCmsConfig,
  type HomepageHighlightItem,
} from "@/services/settings/homepage-cms.service";
import styles from "./TrustStrip.module.css";

const trustCopy: Record<
  SiteLocale,
  Array<{ title: string; detail: string; icon: "scholar" | "live" | "bilingual" | "structured" }>
> = {
  en: [
    {
      title: "Authentic Scholarship",
      detail: "Grounded in classical Quran, Hadith, and Fiqh sources",
      icon: "scholar",
    },
    {
      title: "Live Guided Classes",
      detail: "Interactive one-on-one and small-group sessions",
      icon: "live",
    },
    {
      title: "Bilingual Instruction",
      detail: "Dedicated Urdu, English, and Arabic study tracks",
      icon: "bilingual",
    },
    {
      title: "Structured Milestones",
      detail: "Clear weekly curriculum for children and adults",
      icon: "structured",
    },
  ],
  ur: [
    {
      title: "مستند علمی تدریس",
      detail: "قرآن، حدیث اور فقہ کے معتبر ماخذ پر مبنی نصاب",
      icon: "scholar",
    },
    {
      title: "لائیو رہنمائی کلاسز",
      detail: "انفرادی اور مختصر گروپ آن لائن تدریس",
      icon: "live",
    },
    {
      title: "دو لسانی تعلیم",
      detail: "اردو، انگریزی اور عربی میں علیحدہ تعلیمی سہولت",
      icon: "bilingual",
    },
    {
      title: "منظم تعلیمی مراحل",
      detail: "بچوں اور بڑوں کے لیے واضح ہفتہ وار نظامِ تعلیم",
      icon: "structured",
    },
  ],
  ar: [
    {
      title: "منهجية علمية موثوقة",
      detail: "تدريس مبني على مصادر القرآن والحديث والفقه",
      icon: "scholar",
    },
    {
      title: "دروس مباشرة تفاعلية",
      detail: "جلسات فردية ومجموعات صغيرة بإشراف المعلم",
      icon: "live",
    },
    {
      title: "تعليم متعدد اللغات",
      detail: "مسارات تعليمية مخصصة بالعربية والأردية والإنجليزية",
      icon: "bilingual",
    },
    {
      title: "مراحل دراسية واضحة",
      detail: "خطة أسبوعية منظمة للصغار والكبار",
      icon: "structured",
    },
  ],
};

function renderIcon(kind: HomepageHighlightItem["icon"]) {
  switch (kind) {
    case "scholar":
      return <BookOpenCheck size={20} />;
    case "live":
      return <Users size={20} />;
    case "bilingual":
      return <Globe2 size={20} />;
    case "structured":
      return <GraduationCap size={20} />;
    case "award":
      return <Award size={20} />;
    case "clock":
      return <Clock3 size={20} />;
  }
}

export function TrustStrip({
  locale = "en",
  highlights,
}: {
  locale?: SiteLocale;
  highlights?: HomepageCmsConfig["highlights"];
}) {
  const cmsItems = (highlights || []).filter((item) => item.enabled !== false);
  const items = cmsItems.length
    ? cmsItems.map((item) => ({
        title: resolveCmsText(item.title, locale),
        detail: resolveCmsText(item.description, locale),
        icon: item.icon || ("scholar" as const),
      }))
    : trustCopy[locale] ?? trustCopy.en;
  const isRtl = locale === "ur" || locale === "ar";

  return (
    <section className={styles.strip} dir={isRtl ? "rtl" : "ltr"}>
      <Container>
        <div className={styles.grid}>
          {items.map((item) => (
            <div key={item.title} className={styles.item}>
              <div className={styles.iconBox} aria-hidden="true">
                {renderIcon(item.icon)}
              </div>
              <div className={styles.text}>
                <strong className={styles.title}>{item.title}</strong>
                <span className={styles.detail}>{item.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
