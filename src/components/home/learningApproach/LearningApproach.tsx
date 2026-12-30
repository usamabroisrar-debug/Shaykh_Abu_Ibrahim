import { Container, Section, SectionTitle } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import {
  resolveCmsText,
  type HomepageCmsConfig,
} from "@/services/settings/homepage-cms.service";
import styles from "./LearningApproach.module.css";

const approachCopy: Record<
  SiteLocale,
  {
    eyebrow: string;
    title: string;
    description: string;
    steps: Array<{ step: string; title: string; detail: string }>;
  }
> = {
  en: {
    eyebrow: "Teaching Methodology",
    title: "A calm, structured approach to authentic Islamic learning",
    description:
      "Every student receives personal attention, clear weekly goals, and consistent teacher feedback.",
    steps: [
      {
        step: "01",
        title: "Personal Level Assessment",
        detail:
          "We begin by understanding the student's reading level, age, schedule, and learning goals.",
      },
      {
        step: "02",
        title: "Live Scholarly Instruction",
        detail:
          "Classes focus on accurate pronunciation, classical understanding, and steady weekly progression.",
      },
      {
        step: "03",
        title: "Revision & Tarbiyah",
        detail:
          "Regular revision, moral guidance, and family communication keep learning grounded and consistent.",
      },
    ],
  },
  ur: {
    eyebrow: "طریقۂ تدریس",
    title: "مستند اسلامی تعلیم کے لیے پرسکون اور منظم انداز",
    description:
      "ہر طالب علم کو انفرادی توجہ، واضح ہفتہ وار اہداف اور استاد کی مستقل رہنمائی فراہم کی جاتی ہے۔",
    steps: [
      {
        step: "01",
        title: "ابتدائی تعلیمی جائزہ",
        detail:
          "طالب علم کی موجودہ سطح، عمر، وقت اور تعلیمی مقاصد کے مطابق درست کورس کا انتخاب کیا جاتا ہے۔",
      },
      {
        step: "02",
        title: "لائیو علمی تدریس",
        detail:
          "کلاسز میں درست مخارج، فہمِ دین اور مرحلہ وار علمی پختگی پر خصوصی توجہ دی جاتی ہے۔",
      },
      {
        step: "03",
        title: "دہرائی اور تربیت",
        detail:
          "باقاعدہ دہرائی، اخلاقی تربیت اور والدین کے ساتھ رابطہ تعلیم کو مضبوط بناتا ہے۔",
      },
    ],
  },
  ar: {
    eyebrow: "منهجية التدريس",
    title: "أسلوب هادئ ومنظم لتعلم العلوم الإسلامية الأصيلة",
    description:
      "يحصل كل طالب على متابعة شخصية وأهداف أسبوعية واضحة وتوجيه مستمر من المعلم.",
    steps: [
      {
        step: "01",
        title: "تقييم المستوى الشخصي",
        detail:
          "نبدأ بمعرفة مستوى القراءة والعمر والجدول المناسب والأهداف التعليمية للطالب.",
      },
      {
        step: "02",
        title: "تدريس مباشر موجه",
        detail:
          "تركز الدروس على صحة النطق والفهم الأصيل والتدرج الأسبوعي الثابت.",
      },
      {
        step: "03",
        title: "المراجعة والتربية",
        detail:
          "المراجعة المنتظمة والتوجيه التربوي والتواصل الأسري تحفظ استمرارية التعلم.",
      },
    ],
  },
};

export function LearningApproach({
  locale = "en",
  methodology,
}: {
  locale?: SiteLocale;
  methodology?: HomepageCmsConfig["methodology"];
}) {
  const copy = approachCopy[locale] ?? approachCopy.en;
  const isRtl = locale === "ur" || locale === "ar";
  const heading = methodology ? resolveCmsText(methodology.heading, locale, copy.title) : copy.title;
  const description = methodology
    ? resolveCmsText(methodology.description, locale, copy.description)
    : copy.description;
  const steps =
    methodology && methodology.steps.length > 0
      ? methodology.steps.map((s, idx) => ({
          step: String(idx + 1).padStart(2, "0"),
          title: resolveCmsText(s.title, locale),
          detail: resolveCmsText(s.detail, locale),
        }))
      : copy.steps;

  return (
    <Section variant="light">
      <Container>
        <div dir={isRtl ? "rtl" : "ltr"}>
          <SectionTitle
            eyebrow={copy.eyebrow}
            title={heading}
            description={description}
            align="left"
          />

          <div className={styles.grid}>
            {steps.map((item) => (
              <article key={item.step} className={styles.card}>
                <span className={styles.step}>{item.step}</span>
                <h3 className={styles.title}>{item.title}</h3>
                <p className={styles.detail}>{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
