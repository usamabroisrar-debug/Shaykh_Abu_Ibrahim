import { ArrowRight } from "lucide-react";
import { Button, Container, Section, SectionTitle } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import { getPublicCourses } from "@/services/course/course.service";
import {
  resolveCmsText,
  type HomepageCmsConfig,
  type HomepageSectionConfig,
} from "@/services/settings/homepage-cms.service";
import { CourseCard } from "./CourseCard";
import styles from "./CoursesSection.module.css";

const copy = {
  en: {
    eyebrow: "Core Courses",
    title: "Choose the right Quran and Islamic studies pathway",
    description:
      "Start with Qaida, Nazra, Hifz, Tajweed, Tafseer, or Dars-e-Nizami through guided online classes.",
    note:
      "Every course is built around live teaching, clear milestones, and family-friendly scheduling.",
    cta: "View All Courses",
  },
  ur: {
    eyebrow: "اہم کورسز",
    title: "قرآن اور اسلامی علوم کے لیے درست تعلیمی راستہ منتخب کریں",
    description:
      "قاعدہ، ناظرہ، حفظ، تجوید، تفسیر، یا درسِ نظامی کی تعلیم رہنمائی والی آن لائن کلاسز کے ذریعے حاصل کریں۔",
    note:
      "ہر کورس لائیو تدریس، واضح مراحل، اور خاندان کے لیے آسان شیڈول کے ساتھ بنایا گیا ہے۔",
    cta: "تمام کورسز دیکھیں",
  },
  ar: {
    eyebrow: "الدورات الأساسية",
    title: "اختر المسار المناسب للقرآن والدراسات الإسلامية",
    description:
      "ابدأ بالقاعدة أو القراءة أو الحفظ أو التجويد أو التفسير أو درس نظامي من خلال دروس مباشرة موجهة.",
    note:
      "كل دورة مبنية على تعليم مباشر ومراحل واضحة وجدول مناسب للعائلات.",
    cta: "عرض جميع الدورات",
  },
} as const;

export async function CoursesSection({
  locale = "en",
  featuredConfig,
  sectionConfig,
}: {
  locale?: SiteLocale;
  featuredConfig?: HomepageCmsConfig["featuredCourses"];
  sectionConfig?: HomepageSectionConfig;
}) {
  const content = copy[locale];
  const allCourses = await getPublicCourses();

  const maxDesktop = sectionConfig?.maxItems || featuredConfig?.maxDesktop || 6;
  const maxMobile = sectionConfig?.mobileMaxItems || featuredConfig?.maxMobile || 3;
  const orderedIds = featuredConfig?.orderedCourseIds || [];

  let featuredCourses = allCourses;
  if (orderedIds.length > 0) {
    const byId = new Map(allCourses.map((c) => [c.id, c]));
    const picked = orderedIds
      .map((id) => byId.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    if (picked.length > 0) {
      featuredCourses = picked;
    }
  } else {
    const blueprintFirst = [
      ...allCourses.filter((c) => c.id.startsWith("bp-")),
      ...allCourses.filter((c) => !c.id.startsWith("bp-")),
    ];
    const seen = new Set<string>();
    const uniqueByCategory = blueprintFirst.filter((c) => {
      if (seen.has(c.category)) return false;
      seen.add(c.category);
      return true;
    });
    const flagged = allCourses.filter((c) => c.featured);
    featuredCourses = flagged.length >= 3 ? uniqueByCategory : allCourses;
  }

  const visibleCourses = featuredCourses.slice(0, maxDesktop);
  const title = resolveCmsText(sectionConfig?.heading, locale, content.title);
  const description = resolveCmsText(sectionConfig?.description, locale, content.description);
  const ctaLabel = resolveCmsText(sectionConfig?.ctaLabel, locale, content.cta);
  const ctaHref = sectionConfig?.ctaHref || "/courses";

  return (
    <Section className={styles.section}>
      <Container>
        <div className={styles.header}>
          <SectionTitle
            eyebrow={content.eyebrow}
            title={title}
            description={description}
            align="left"
          />

          <div className={styles.actions}>
            <p className={styles.note}>{content.note}</p>
            <Button href={ctaHref} variant="secondary">
              {ctaLabel}
              <ArrowRight size={18} />
            </Button>
          </div>
        </div>

        <div className={styles.grid}>
          {visibleCourses.map((course, idx) => (
            <div
              key={course.id}
              className={idx >= maxMobile ? styles.desktopOnlyCard : undefined}
            >
              <CourseCard course={course} locale={locale} variant="compact" />
            </div>
          ))}
        </div>

        {visibleCourses.length > maxMobile ? (
          <div className={styles.mobileViewAll}>
            <Button href={ctaHref} variant="secondary">
              {ctaLabel}
              <ArrowRight size={18} />
            </Button>
          </div>
        ) : null}
      </Container>
    </Section>
  );
}
