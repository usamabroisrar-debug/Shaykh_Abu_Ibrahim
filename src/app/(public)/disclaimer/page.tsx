import { UtilityPage } from "@/components/public/utility/UtilityPage";
import type { SiteLocale } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";

export const revalidate = 300;

export const metadata = buildMetadata({
  title: "Disclaimer",
  description:
    "Read the educational and scholarly disclaimer for Al-Shaikh Abu Ibrahim Israr Ahmed articles, rulings, and online Islamic courses.",
  path: "/disclaimer",
});

export function DisclaimerContent({ locale = "en" }: { locale?: SiteLocale }) {
  const copy = {
    en: {
      eyebrow: "Disclaimer",
      title: "Educational & scholarly guidance disclaimer",
      description:
        "All articles, daily reminders, and online courses published on Al-Shaikh Abu Ibrahim Israr Ahmed are intended for authentic Islamic education and general spiritual benefit.",
      detailsEyebrow: "Important Notice",
      detailsTitle: "Scope of educational content",
      detailsDescription:
        "Please review the following clarifications regarding articles, Islamic rulings, and external links.",
      sections: [
        {
          title: "Educational & General Guidance",
          body: "Published articles, Hadith explanations, and Fiqh discussions aim to educate readers based on authentic Islamic sources. Personal, legal, inheritance, or complex family matters should always be discussed directly with a qualified scholar.",
        },
        {
          title: "Accuracy & Scholarly Review",
          body: "Care is taken to verify references from the Quran, authentic Hadith collections, and classical scholarship. If you notice any typographical or citation error, please inform us so it can be reviewed promptly.",
        },
        {
          title: "Online Courses & Communication",
          body: "Course schedules, formats, and enrollment arrangements are coordinated directly through our official academy channels and WhatsApp (0300-3454863).",
        },
        {
          title: "External Links & Future Advertising",
          body: "External social or resource links are provided for convenience. Any future educational or advertising placements will be clearly separated from scholarly content.",
        },
      ],
      primary: "Contact Us",
      secondary: "Privacy Policy",
    },
    ur: {
      eyebrow: "ڈسکلیمر",
      title: "تعلیمی اور علمی رہنمائی سے متعلق وضاحت",
      description:
        "الشیخ ابو ابراہیم اسرار احمد پلیٹ فارم پر شائع ہونے والے تمام مضامین، روزانہ یاددہانیاں، اور آن لائن کورسز مستند اسلامی تعلیم اور عمومی اصلاحی فائدے کے لیے ہیں۔",
      detailsEyebrow: "اہم اطلاع",
      detailsTitle: "تعلیمی مواد کا دائرہ کار",
      detailsDescription:
        "مضامین، شرعی مسائل، اور بیرونی روابط کے حوالے سے درج ذیل نکات ملاحظہ فرمائیں۔",
      sections: [
        {
          title: "تعلیمی اور عمومی رہنمائی",
          body: "شائع شدہ مضامین، حدیث کی تشریحات، اور فقہی مباحث مستند اسلامی مصادر کی روشنی میں تعلیم کے لیے ہیں۔ ذاتی، قانونی، وراثت، یا پیچیدہ عائلی مسائل کے لیے براہِ راست مستند عالمِ دین سے رجوع کریں۔",
        },
        {
          title: "تحقیق اور حوالہ جات کی درستگی",
          body: "قرآن، مستند احادیث، اور معتبر علمی کتابوں سے حوالہ جات کی تصدیق کا پورا خیال رکھا جاتا ہے۔ اگر کہیں کتابت یا حوالے کی کوئی غلطی نظر آئے تو ہمیں مطلع کریں۔",
        },
        {
          title: "آن لائن کورسز اور رابطہ",
          body: "کورسز کے اوقات، طریقہ کار، اور داخلے کی تفصیلات ہمارے آفیشل ذرائع اور واٹس ایپ (0300-3454863) کے ذریعے طے کی جاتی ہیں۔",
        },
        {
          title: "بیرونی روابط اور اشتہارات",
          body: "سوشل میڈیا یا تعلیمی روابط سہولت کے لیے دیے جاتے ہیں۔ مستقبل میں کوئی بھی اشتہاری جگہ علمی مواد سے واضح طور پر الگ رکھی جائے گی۔",
        },
      ],
      primary: "رابطہ کریں",
      secondary: "پرائیویسی پالیسی",
    },
    ar: {
      eyebrow: "إخلاء المسؤولية",
      title: "توضيح حول المحتوى التعليمي والإرشاد الشرعي",
      description:
        "تهدف جميع المقالات والتذكيرات اليومية والدورات المنشورة في منصة الشيخ أبو إبراهيم إسرار أحمد إلى التعليم الإسلامي الموثوق والنفع العام.",
      detailsEyebrow: "تنبيه مهم",
      detailsTitle: "نطاق المحتوى التعليمي",
      detailsDescription:
        "يرجى الاطلاع على التوضيحات التالية بشأن المقالات والأحكام الشرعية والروابط الخارجية.",
      sections: [
        {
          title: "التعليم والإرشاد العام",
          body: "تهدف المقالات وشروح الأحاديث والمسائل الفقهية إلى التعليم وفق المصادر الإسلامية الموثوقة. أما القضايا الشخصية والقانونية والميراث والمسائل الأسرية المعقدة فينبغي استشارة عالم مختص بشأنها مباشرة.",
        },
        {
          title: "الدقة والمراجعة العلمية",
          body: "يُبذل الجهد للتحقق من المراجع من القرآن والسنة الصحيحة والمصادر المعتبرة. وفي حال ملاحظة أي خطأ مطبعي أو توثيقي يرجى إبلاغنا لمراجعته.",
        },
        {
          title: "الدورات الإلكترونية والتواصل",
          body: "يتم تنسيق جداول الدورات والتسجيل عبر قنواتنا الرسمية وواتساب (0300-3454863).",
        },
        {
          title: "الروابط الخارجية والإعلانات المستقبلية",
          body: "تُوفّر الروابط الخارجية للتيسير، وسيتم فصل أي مساحات إعلانية مستقبلية بوضوح عن المحتوى العلمي.",
        },
      ],
      primary: "اتصل بنا",
      secondary: "سياسة الخصوصية",
    },
  }[locale];

  return (
    <UtilityPage
      eyebrow={copy.eyebrow}
      title={copy.title}
      description={copy.description}
      detailsEyebrow={copy.detailsEyebrow}
      detailsTitle={copy.detailsTitle}
      detailsDescription={copy.detailsDescription}
      sections={copy.sections}
      primaryCta={{ label: copy.primary, href: "/contact" }}
      secondaryCta={{ label: copy.secondary, href: "/privacy-policy" }}
    />
  );
}

export default function DisclaimerRoute() {
  return <DisclaimerContent locale="en" />;
}
