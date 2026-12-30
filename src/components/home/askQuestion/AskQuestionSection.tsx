import { Container, Section, SectionTitle } from "@/components/shared";
import { siteConfig } from "@/config/site";
import type { SiteLocale } from "@/lib/locale";
import {
  resolveCmsText,
  type HomepageSectionConfig,
} from "@/services/settings/homepage-cms.service";
import { AskQuestionForm } from "./AskQuestionForm";
import styles from "./AskQuestionSection.module.css";

const copyByLocale = {
  en: {
    eyebrow: "Ask a Question",
    title: "Seek authentic Islamic guidance",
    description:
      "Submit your question on Hadith, Islamic Fiqh, Seerah, or online courses directly to Al-Shaikh Abu Ibrahim Israr Ahmed.",
    points: [
      {
        title: "Scholarly Guidance",
        text: "Questions are reviewed carefully based on authentic Quran and Sunnah sources.",
      },
      {
        title: "Direct WhatsApp Support",
        text: `Reach us directly on WhatsApp at ${siteConfig.whatsappDisplay}.`,
      },
      {
        title: "Private & Respectful",
        text: "Your contact details and questions remain confidential.",
      },
    ],
  },
  ur: {
    eyebrow: "سوال پوچھیں",
    title: "مستند شرعی و تعلیمی رہنمائی حاصل کریں",
    description:
      "حدیث، فقہ اسلامی، سیرت، یا آن لائن کورسز سے متعلق اپنا سوال براہِ راست الشیخ ابو ابراہیم اسرار احمد کو ارسال کریں۔",
    points: [
      {
        title: "مستند علمی رہنمائی",
        text: "سوالات کا جواب قرآن و سنت کے مستند مصادر کی روشنی میں دیا جاتا ہے۔",
      },
      {
        title: "براہِ راست واٹس ایپ رابطہ",
        text: `واٹس ایپ نمبر ${siteConfig.whatsappDisplay} پر براہِ راست رابطہ کریں۔`,
      },
      {
        title: "رازداری اور احترام",
        text: "آپ کی معلومات اور سوالات مکمل طور پر محفوظ رہتے ہیں۔",
      },
    ],
  },
  ar: {
    eyebrow: "اسأل سؤالاً",
    title: "اطلب الإرشاد الإسلامي الموثوق",
    description:
      "أرسل سؤالك في الحديث أو الفقه أو السيرة أو الدورات الإلكترونية مباشرة إلى الشيخ أبو إبراهيم إسرار أحمد.",
    points: [
      {
        title: "إرشاد علمي موثوق",
        text: "تُراجع الأسئلة بعناية وفق مصادر القرآن والسنة الصحيحة.",
      },
      {
        title: "تواصل مباشر عبر واتساب",
        text: `تواصل معنا مباشرة على واتساب: ${siteConfig.whatsappDisplay}.`,
      },
      {
        title: "خصوصية واحترام",
        text: "تبقى بياناتك وأسئلتك محفوظة بسرية تامة.",
      },
    ],
  },
} as const;

export function AskQuestionSection({
  locale = "en",
  sectionConfig,
}: {
  locale?: SiteLocale;
  sectionConfig?: HomepageSectionConfig;
}) {
  const copy = copyByLocale[locale];
  const title = resolveCmsText(sectionConfig?.heading, locale, copy.title);
  const description = resolveCmsText(sectionConfig?.description, locale, copy.description);

  return (
    <div id="ask-question">
      <Section>
        <Container className={styles.grid}>
          <div className={styles.infoCard}>
            <SectionTitle
              eyebrow={copy.eyebrow}
              title={title}
              description={description}
              align="left"
            />

            <div className={styles.infoList}>
              {copy.points.map((item) => (
                <div key={item.title} className={styles.infoItem}>
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.formCard}>
            <AskQuestionForm locale={locale} />
          </div>
        </Container>
      </Section>
    </div>
  );
}
