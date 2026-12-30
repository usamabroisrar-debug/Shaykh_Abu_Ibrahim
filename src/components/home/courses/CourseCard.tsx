import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award } from "lucide-react";
import { CourseOutlineAccordion } from "@/components/courses/CourseOutlineAccordion";
import type { Course } from "@/data/courses";
import {
  resolveLocalizedInlineText,
  resolveLocalizedRichText,
  type LocalizedTextValue,
} from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import { getCourseImagePath } from "@/utils/course-image";
import { buildCourseWhatsAppUrl } from "@/utils/whatsapp";
import styles from "./CourseCard.module.css";

type CourseCardProps = {
  course: Course;
  locale: SiteLocale;
  variant?: "compact" | "full";
};

const labels = {
  en: {
    popular: "Featured",
    enrollmentOpen: "Enrollment Open",
    free: "Free enrollment",
    certificate: "Certificate included",
    details: "Details",
    apply: "Apply",
    level: "Level",
    duration: "Duration",
    classDuration: "Class",
    schedule: "Schedule",
    mode: "Mode",
    audience: "Audience",
    ageGroup: "Age Group",
    prerequisites: "Prerequisites",
  },
  ur: {
    popular: "نمایاں",
    enrollmentOpen: "داخلہ جاری ہے",
    free: "مفت داخلہ",
    certificate: "سرٹیفکیٹ شامل ہے",
    details: "تفصیل",
    apply: "داخلہ",
    level: "سطح",
    duration: "مدت",
    classDuration: "کلاس وقت",
    schedule: "شیڈول",
    mode: "طریقہ",
    audience: "طلبہ",
    ageGroup: "عمر",
    prerequisites: "شرائط",
  },
  ar: {
    popular: "مميز",
    enrollmentOpen: "التسجيل مفتوح",
    free: "تسجيل مجاني",
    certificate: "الشهادة مشمولة",
    details: "التفاصيل",
    apply: "التسجيل",
    level: "المستوى",
    duration: "المدة",
    classDuration: "الحصة",
    schedule: "الجدول",
    mode: "النمط",
    audience: "الفئة",
    ageGroup: "العمر",
    prerequisites: "المتطلبات",
  },
} as const;

const categoryLabels: Record<string, Partial<Record<SiteLocale, string>>> = {
  Qaida: { ur: "قاعدہ", ar: "القاعدة" },
  Nazra: { ur: "ناظرہ", ar: "القراءة" },
  Hifz: { ur: "حفظ", ar: "الحفظ" },
  Tajweed: { ur: "تجوید", ar: "التجويد" },
  Tarjuma: { ur: "ترجمہ", ar: "الترجمة" },
  Tafseer: { ur: "تفسیر", ar: "التفسير" },
  Hadith: { ur: "حدیث", ar: "الحديث" },
  Fiqh: { ur: "فقہ", ar: "الفقه" },
  Arabic: { ur: "عربی", ar: "العربية" },
  Kids: { ur: "بچوں کے لیے", ar: "للأطفال" },
};

const titleOverrides: Record<string, Partial<Record<SiteLocale, string>>> = {
  "qaida-course": { ur: "قاعدہ کورس", ar: "دورة القاعدة" },
  "qaida-foundation-program": { ur: "قاعدہ فاؤنڈیشن پروگرام", ar: "برنامج تأسيس القاعدة" },
  "nazra-quran": { ur: "ناظرہ قرآن", ar: "قراءة القرآن" },
  "nazra-quran-program": { ur: "ناظرہ قرآن پروگرام", ar: "برنامج قراءة القرآن" },
  "hifz-ul-quran": { ur: "حفظ القرآن", ar: "حفظ القرآن" },
  "hifz-support-revision-circle": { ur: "حفظ اور دہرائی", ar: "الحفظ والمراجعة" },
  "tajweed-course": { ur: "تجوید کورس", ar: "دورة التجويد" },
  "tajweed-improvement-track": { ur: "تجوید امپروومنٹ ٹریک", ar: "مسار تحسين التجويد" },
  "quran-translation": { ur: "قرآن ترجمہ", ar: "ترجمة القرآن" },
  "tafseer-course": { ur: "تفسیر کورس", ar: "دورة التفسير" },
  "tafseer-guidance-program": { ur: "تفسیر رہنمائی پروگرام", ar: "برنامج إرشاد التفسير" },
  "hadith-studies": { ur: "حدیث اسٹڈیز", ar: "دراسات الحديث" },
  "fiqh-essentials": { ur: "فقہ ضروریات", ar: "أساسيات الفقه" },
  "dars-e-nizami": { ur: "درسِ نظامی", ar: "درس نظامي" },
  "dars-e-nizami-program": { ur: "درسِ نظامی پروگرام", ar: "برنامج درس نظامي" },
};

function normalizeInstructorName(name?: string | null) {
  const value = name?.trim();

  if (!value || /shayk?h?\s+abdul\s+hadi/i.test(value)) {
    return "Shaykh Abu Ibrahim";
  }

  return value;
}

function hasUnavailableCopy(value: string) {
  return (
    value.includes("Content is not available") ||
    value.includes("مواد ابھی دستیاب نہیں") ||
    value.includes("غير متاح")
  );
}

function resolveText(
  value: LocalizedTextValue,
  locale: SiteLocale,
  resolver: typeof resolveLocalizedInlineText | typeof resolveLocalizedRichText
) {
  const resolved = resolver(value, locale).trim();

  if (resolved && !hasUnavailableCopy(resolved)) {
    return resolved;
  }

  return resolver(value, "en").trim() || String(value || "").trim();
}

export function CourseCard({ course, locale, variant = "compact" }: CourseCardProps) {
  const copy = labels[locale];
  const title =
    titleOverrides[course.slug]?.[locale] ||
    resolveText(course.title, locale, resolveLocalizedInlineText);
  const category = categoryLabels[course.category]?.[locale] || course.category;
  const description = resolveText(
    course.rawDescription || course.shortDescription,
    locale,
    resolveLocalizedRichText
  );
  const enrollmentLabel =
    course.structuredInfo?.enrollmentInfo?.trim() ||
    (course.price === 0 ? copy.free : `$${course.price.toFixed(0)}`);

  const englishTitle = resolveText(course.title, "en", resolveLocalizedInlineText);
  const customWhatsappMessage = course.whatsappMessage
    ? resolveText(course.whatsappMessage, locale, resolveLocalizedRichText)
    : "";
  const whatsappEnrollUrl = buildCourseWhatsAppUrl(
    englishTitle,
    customWhatsappMessage
  );
  const whatsappLabel =
    locale === "ur"
      ? "واٹس ایپ داخلہ"
      : locale === "ar"
        ? "التسجيل عبر واتساب"
        : "Enroll via WhatsApp";

  const infoItems: Array<{ label: string; value: string }> = [
    { label: copy.level, value: course.level },
    ...(course.duration ? [{ label: copy.duration, value: course.duration }] : []),
    ...(course.structuredInfo?.classDuration
      ? [{ label: copy.classDuration, value: course.structuredInfo.classDuration }]
      : []),
    ...(course.structuredInfo?.daysPerWeek
      ? [{ label: copy.schedule, value: course.structuredInfo.daysPerWeek }]
      : []),
    ...(course.structuredInfo?.learningMode
      ? [{ label: copy.mode, value: course.structuredInfo.learningMode }]
      : []),
    ...(variant === "full" && course.structuredInfo?.audience
      ? [{ label: copy.audience, value: course.structuredInfo.audience }]
      : []),
    ...(variant === "full" && course.structuredInfo?.ageGroup
      ? [{ label: copy.ageGroup, value: course.structuredInfo.ageGroup }]
      : []),
    ...(variant === "full" && course.structuredInfo?.prerequisites
      ? [{ label: copy.prerequisites, value: course.structuredInfo.prerequisites }]
      : []),
  ];
  const visibleInfoItems = variant === "compact" ? infoItems.slice(0, 4) : infoItems;

  return (
    <article className={styles.card}>
      <div className={styles.imageWrap}>
        <Image
          src={getCourseImagePath(course.image)}
          alt={title}
          width={720}
          height={420}
          sizes="(max-width: 768px) calc(100vw - 32px), (max-width: 1120px) 48vw, 360px"
          className={styles.image}
        />
      </div>

      <div className={styles.topRow}>
        <span className={styles.category}>{category}</span>
        {course.featured ? (
          <span className={styles.popular}>{copy.popular}</span>
        ) : (
          <span className={styles.statusTag}>{copy.enrollmentOpen}</span>
        )}
      </div>

      <h3 className={styles.title}>{title}</h3>
      <p className={styles.description}>{description}</p>

      <div className={styles.teacher}>
        <strong>{normalizeInstructorName(course.teacher.name)}</strong>
        <span>{resolveText(course.teacher.designation, locale, resolveLocalizedInlineText)}</span>
      </div>

      {visibleInfoItems.length > 0 ? (
        <dl className={styles.infoGrid}>
          {visibleInfoItems.map((item) => (
            <div key={item.label} className={styles.infoCell}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <CourseOutlineAccordion
        modules={course.curriculumModules}
        fallbackItems={course.curriculum}
        detailsHref={`/courses/${course.slug}`}
        locale={locale}
        compact={variant === "compact"}
      />

      <div className={styles.footer}>
        <div>
          <strong className={styles.price}>{enrollmentLabel}</strong>
          <p className={styles.certificate}>
            <Award size={14} />
            {copy.certificate}
          </p>
        </div>

        <div className={styles.cardActions}>
          <Link href={`/courses/${course.slug}`} className={styles.link}>
            {copy.details} <ArrowRight size={16} />
          </Link>
          <a
            href={whatsappEnrollUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.applyLink}
          >
            {whatsappLabel}
          </a>
        </div>
      </div>
    </article>
  );
}
