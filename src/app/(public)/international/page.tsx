import { Clock, Globe2, Languages, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/public/PageHero/PageHero";
import { Badge, Button, Card, Container, Section, SectionTitle } from "@/components/shared";
import { siteConfig } from "@/config/site";
import type { SiteLocale } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";

export const revalidate = 300;

export const metadata = buildMetadata({
  title: "International Online Quran Academy | Worldwide & Pakistan",
  description:
    "Live one-on-one and family Quran, Tajweed, Hifz, Tafseer, Hadith, and Fiqh classes scheduled across Pakistan, USA, UK, Canada, Australia, New Zealand, Saudi Arabia, UAE, and India.",
  path: "/international",
  keywords: [
    "Online Quran Academy Pakistan",
    "Online Quran Academy USA",
    "Online Quran Academy UK",
    "Online Quran Academy Canada",
    "Online Quran Academy Australia",
    "Online Quran Academy UAE",
    "Online Quran Academy Saudi Arabia",
    "International Online Quran Classes",
  ],
});

const regions = [
  {
    name: { en: "United States (USA)", ur: "امریکہ (USA)", ar: "الولايات المتحدة" },
    zones: "EST • CST • MST • PST",
    detail: {
      en: "After-school, evening, and weekend slots tailored for families across New York, Chicago, Dallas, and California.",
      ur: "نیویارک، شکاگو، ڈیلس اور کیلیفورنیا کے خاندانوں کے لیے اسکول کے بعد، شام اور ویک اینڈ اوقات۔",
      ar: "أوقات مسائية وعطلات نهاية الأسبوع مناسبة للعائلات في الولايات المتحدة.",
    },
  },
  {
    name: { en: "United Kingdom (UK)", ur: "برطانیہ (UK)", ar: "المملكة المتحدة" },
    zones: "GMT • BST",
    detail: {
      en: "Structured morning and after-school live Quran and Tajweed sessions aligned with UK school terms.",
      ur: "برطانوی اسکول اوقات کے مطابق صبح اور بعد از اسکول لائیو قرآن اور تجوید کلاسز۔",
      ar: "حصص مباشرة للقرآن والتجويد متوافقة مع أوقات الدراسة في المملكة المتحدة.",
    },
  },
  {
    name: { en: "Canada", ur: "کینیڈا", ar: "كندا" },
    zones: "EST • CST • MST • PST",
    detail: {
      en: "Flexible family scheduling in English, Urdu, and Arabic for learners in Toronto, Vancouver, and Calgary.",
      ur: "ٹورنٹو، وینکوور اور کیلگری کے طلبہ کے لیے انگریزی، اردو اور عربی میں لچکدار کلاسز۔",
      ar: "جداول مرنة للعائلات في كندا باللغات الإنجليزية والأردية والعربية.",
    },
  },
  {
    name: { en: "Pakistan & India", ur: "پاکستان اور بھارت", ar: "باكستان والهند" },
    zones: "PKT (UTC+5) • IST (UTC+5:30)",
    detail: {
      en: "Dedicated morning, afternoon, and evening live classes in Urdu and English for students and families across Pakistan and India.",
      ur: "پاکستان اور بھارت کے طلبہ و خاندانوں کے لیے اردو اور انگریزی میں صبح، دوپہر اور شام کی لائیو کلاسز۔",
      ar: "حصص مباشرة صباحية ومسائية باللغتين الأردية والإنجليزية لطلاب باكستان والهند.",
    },
  },
  {
    name: { en: "Saudi Arabia, UAE & GCC", ur: "سعودی عرب، یو اے ای اور خلیج", ar: "السعودية والإمارات ودول الخليج" },
    zones: "AST (UTC+3) • GST (UTC+4)",
    detail: {
      en: "Convenient Gulf-timezone scheduling for Qaida, Nazra, Hifz, Tajweed, and classical Islamic studies in Arabic, Urdu, or English.",
      ur: "خلیجی ٹائم زون کے مطابق عربی، اردو اور انگریزی میں قاعدہ، ناظرہ، حفظ، تجوید اور اسلامی علوم کی سہولت۔",
      ar: "مواعيد ملائمة لتوقيت السعودية والخليج لدراسة القاعدة والقراءة والحفظ والتجويد والعلوم الشرعية.",
    },
  },
  {
    name: { en: "Australia & New Zealand", ur: "آسٹریلیا اور نیوزی لینڈ", ar: "أستراليا ونيوزيلندا" },
    zones: "AEST • AWST • NZST",
    detail: {
      en: "Dedicated morning and evening live sessions accommodating Sydney, Melbourne, Perth, and Auckland timezones.",
      ur: "سڈنی، میلبورن، پرتھ اور آکلینڈ کے ٹائم زونز کے مطابق صبح اور شام کی لائیو کلاسز۔",
      ar: "جلسات مباشرة صباحية ومسائية تناسب التوقيت الأسترالي والنيوزيلندي.",
    },
  },
];

export function InternationalPageContent({ locale = "en" }: { locale?: SiteLocale }) {
  const copy = {
    en: {
      eyebrow: "Global Online Access",
      title: "Live Online Quran & Islamic Classes Worldwide (Including Pakistan)",
      description:
        "Join structured one-on-one and family-friendly live sessions scheduled around your local timezone, taught in English, Urdu, or Arabic.",
      primaryCta: "Apply for Admission",
      secondaryCta: "Explore Courses",
      sectionEyebrow: "Verified Timezone Coverage",
      sectionTitle: "Designed for Muslim families worldwide",
      sectionDesc:
        "All classes are delivered live online with flexible timezone coordination during admission.",
      highlights: [
        { icon: Clock, title: "Timezone-Matched Slots", text: "Schedule sessions around work, school, and family routines." },
        { icon: Languages, title: "EN / UR / AR Support", text: "Study in the language your household is most comfortable with." },
        { icon: ShieldCheck, title: "Structured Curriculum", text: "Clear progression from Qaida and Nazra to Tajweed, Hifz, Hadith, and Fiqh." },
      ],
    },
    ur: {
      eyebrow: "عالمی آن لائن رسائی",
      title: "امریکہ، برطانیہ، کینیڈا، آسٹریلیا اور یو اے ای کے لیے آن لائن قرآن اکیڈمی",
      description:
        "اپنے مقامی ٹائم زون کے مطابق انگریزی، اردو یا عربی میں لائیو ون ٹو ون اور خاندانی اسلامی کلاسز حاصل کریں۔",
      primaryCta: "داخلہ کے لیے اپلائی کریں",
      secondaryCta: "کورسز دیکھیں",
      sectionEyebrow: "مقامی ٹائم زون سہولت",
      sectionTitle: "دنیا بھر کے مسلمان خاندانوں کے لیے منظم تعلیم",
      sectionDesc: "تمام کلاسز داخلے کے وقت آپ کے ٹائم زون کے مطابق ترتیب دی جاتی ہیں۔",
      highlights: [
        { icon: Clock, title: "ٹائم زون کے مطابق اوقات", text: "اسکول، دفتر اور خاندانی مصروفیات کے مطابق کلاس شیڈول۔" },
        { icon: Languages, title: "انگریزی، اردو اور عربی", text: "اپنی سہولت کی زبان میں مستند اسلامی تعلیم۔" },
        { icon: ShieldCheck, title: "منظم نصاب", text: "قاعدہ اور ناظرہ سے تجوید، حفظ، حدیث اور فقہ تک واضح مرحلہ وار نظام۔" },
      ],
    },
    ar: {
      eyebrow: "الوصول العالمي عبر الإنترنت",
      title: "دروس القرآن والعلوم الإسلامية المباشرة في أمريكا وبريطانيا وكندا وأستراليا والإمارات",
      description:
        "انضم إلى حصص مباشرة فردية وعائلية منظمة وفق منطقتك الزمنية باللغة الإنجليزية أو الأردية أو العربية.",
      primaryCta: "تقديم طلب القبول",
      secondaryCta: "استكشف الدورات",
      sectionEyebrow: "تغطية المناطق الزمنية",
      sectionTitle: "مصممة للعائلات المسلمة حول العالم",
      sectionDesc: "تُنسَّق جميع الحصص المباشرة بما يناسب توقيتك المحلي عند القبول.",
      highlights: [
        { icon: Clock, title: "مواعيد وفق توقيتك", text: "تنسيق الحصص بما يناسب المدرسة والعمل والأسرة." },
        { icon: Languages, title: "الإنجليزية والأردية والعربية", text: "التعلم باللغة الأنسب للطالب والأسرة." },
        { icon: ShieldCheck, title: "منهج متدرج", text: "مسار واضح من القاعدة والتلاوة إلى التجويد والحفظ والحديث والفقه." },
      ],
    },
  }[locale];

  const webPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "International Online Quran Academy",
    url: `${siteConfig.url}${locale === "en" ? "" : `/locale/${locale}`}/international`,
    inLanguage: locale,
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />
      <PageHero
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        primaryCta={{ label: copy.primaryCta, href: "/admission" }}
        secondaryCta={{ label: copy.secondaryCta, href: "/courses" }}
      />

      <Section>
        <Container>
          <SectionTitle
            eyebrow={copy.sectionEyebrow}
            title={copy.sectionTitle}
            description={copy.sectionDesc}
            align="center"
          />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "20px", marginTop: "28px" }}>
            {regions.map((region) => (
              <Card key={region.name.en}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px" }}>
                  <Badge variant="gold">{region.zones}</Badge>
                  <Globe2 size={18} aria-hidden="true" />
                </div>
                <h2 style={{ fontSize: "1.12rem", marginBottom: "8px" }}>{region.name[locale]}</h2>
                <p style={{ color: "var(--color-text-muted)", lineHeight: 1.6, margin: 0 }}>
                  {region.detail[locale]}
                </p>
              </Card>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "18px", marginTop: "32px" }}>
            {copy.highlights.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title}>
                  <Icon size={20} aria-hidden="true" />
                  <h3 style={{ fontSize: "1.02rem", marginTop: "10px", marginBottom: "6px" }}>{item.title}</h3>
                  <p style={{ color: "var(--color-text-muted)", margin: 0, lineHeight: 1.55 }}>{item.text}</p>
                </Card>
              );
            })}
          </div>

          <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "32px", flexWrap: "wrap" }}>
            <Button href="/admission" variant="primary">
              {copy.primaryCta}
            </Button>
            <Button href="/courses" variant="secondary">
              {copy.secondaryCta}
            </Button>
          </div>
        </Container>
      </Section>
    </>
  );
}

export default function InternationalRoute() {
  return <InternationalPageContent locale="en" />;
}
