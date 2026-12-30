import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Badge,
  Button,
  Container,
  Section,
  SectionTitle,
} from "@/components/shared";
import { EnrollmentButton } from "@/components/lms/EnrollmentButton";
import { siteConfig } from "@/config/site";
import {
  resolveLocalizedInlineText,
  resolveLocalizedLines,
  resolveLocalizedRichText,
} from "@/lib/content-localization";
import type { SiteLocale } from "@/lib/locale";
import {
  getPublicCourseBySlug,
  getPublicCourses,
} from "@/services/course/course.service";
import { getCourseImagePath } from "@/utils/course-image";
import { buildCourseWhatsAppUrl } from "@/utils/whatsapp";
import styles from "./CourseDetailPage.module.css";

type CourseDetailPageProps = {
  slug: string;
  locale?: SiteLocale;
};

export async function CourseDetailPage({ slug, locale = "en" }: CourseDetailPageProps) {
  const course = await getPublicCourseBySlug(slug);

  if (!course) {
    notFound();
  }

  const relatedBooksOrCourses = (await getPublicCourses())
    .filter((item) => item.featured)
    .filter((item) => item.slug !== course.slug)
    .slice(0, 3);
  const relatedCourses = relatedBooksOrCourses;
  const curriculumLines = resolveLocalizedLines(course.rawContent || course.curriculum.join("\n"), locale);
  const modules =
    course.curriculumModules && course.curriculumModules.length > 0
      ? course.curriculumModules
      : [
          {
            id: "default-module",
            title:
              locale === "ur"
                ? "اہم تعلیمی موضوعات"
                : locale === "ar"
                  ? "المحاور التعليمية الأساسية"
                  : "Core Study Topics",
            topics: curriculumLines,
          },
        ];

  const infoGridItems: Array<{ label: string; value: string }> = [
    {
      label: locale === "ur" ? "سطح" : locale === "ar" ? "المستوى" : "Learning Level",
      value: course.level,
    },
    ...(course.duration
      ? [
          {
            label: locale === "ur" ? "کورس مدت" : locale === "ar" ? "مدة الدورة" : "Course Duration",
            value: course.duration,
          },
        ]
      : []),
    ...(course.structuredInfo?.classDuration
      ? [
          {
            label: locale === "ur" ? "کلاس دورانیہ" : locale === "ar" ? "مدة الحصة" : "Class Duration",
            value: course.structuredInfo.classDuration,
          },
        ]
      : []),
    ...(course.structuredInfo?.daysPerWeek
      ? [
          {
            label: locale === "ur" ? "ہفتہ وار کلاسز" : locale === "ar" ? "أيام الأسبوع" : "Days / Week",
            value: course.structuredInfo.daysPerWeek,
          },
        ]
      : []),
    ...(course.structuredInfo?.learningMode
      ? [
          {
            label: locale === "ur" ? "طریقہ تعلیم" : locale === "ar" ? "نمط التعلم" : "Learning Mode",
            value: course.structuredInfo.learningMode,
          },
        ]
      : []),
    ...(course.structuredInfo?.audience
      ? [
          {
            label: locale === "ur" ? "موزوں طلبہ" : locale === "ar" ? "الفئة المستهدفة" : "Audience",
            value: course.structuredInfo.audience,
          },
        ]
      : []),
    ...(course.structuredInfo?.ageGroup
      ? [
          {
            label: locale === "ur" ? "عمر" : locale === "ar" ? "الفئة العمرية" : "Age Group",
            value: course.structuredInfo.ageGroup,
          },
        ]
      : []),
    ...(course.structuredInfo?.enrollmentInfo
      ? [
          {
            label: locale === "ur" ? "داخلہ" : locale === "ar" ? "التسجيل" : "Enrollment",
            value: course.structuredInfo.enrollmentInfo,
          },
        ]
      : []),
  ];
  const copy = {
    en: {
      back: "Back To Courses",
      instructor: "Instructor",
      outcomes: "Outcomes",
      curriculumEyebrow: "Curriculum",
      curriculumTitle: "What students will cover",
      curriculumDescription: "A step-by-step overview of the course structure and practical learning goals.",
      requirementsEyebrow: "Requirements",
      requirementsTitle: "Before enrollment",
      requirementsDescription: "Helpful expectations to make sure students begin with clarity and confidence.",
      relatedEyebrow: "Related Courses",
      relatedTitle: "Continue your learning journey",
      relatedDescription:
        "Explore other academy programs often chosen by students pursuing similar pathways.",
      relatedCta: "Explore course",
    },
    ur: {
      back: "کورسز پر واپس جائیں",
      instructor: "استاد",
      outcomes: "نتائج",
      curriculumEyebrow: "نصاب",
      curriculumTitle: "طلبہ کیا کچھ سیکھیں گے",
      curriculumDescription: "کورس کے ڈھانچے اور عملی تعلیمی اہداف کا مرحلہ وار جائزہ۔",
      requirementsEyebrow: "ضروریات",
      requirementsTitle: "داخلے سے پہلے",
      requirementsDescription: "ایسی بنیادی توقعات جو طلبہ کو وضاحت اور اعتماد کے ساتھ آغاز میں مدد دیں۔",
      relatedEyebrow: "متعلقہ کورسز",
      relatedTitle: "اپنا تعلیمی سفر جاری رکھیں",
      relatedDescription: "ایسے مزید اکیڈمی پروگرام دیکھیں جو ملتے جلتے تعلیمی راستوں کے طلبہ منتخب کرتے ہیں۔",
      relatedCta: "کورس دیکھیں",
    },
    ar: {
      back: "العودة إلى الدورات",
      instructor: "المعلم",
      outcomes: "النتائج",
      curriculumEyebrow: "المنهج",
      curriculumTitle: "ما الذي سيغطيه الطلاب",
      curriculumDescription: "نظرة خطوة بخطوة على هيكل الدورة وأهداف التعلم العملية.",
      requirementsEyebrow: "المتطلبات",
      requirementsTitle: "قبل التسجيل",
      requirementsDescription: "توقعات مفيدة لضمان أن يبدأ الطلاب بوضوح وثقة.",
      relatedEyebrow: "دورات ذات صلة",
      relatedTitle: "واصل رحلتك التعليمية",
      relatedDescription: "استكشف برامج أكاديمية أخرى يختارها غالبًا الطلاب ذوو المسارات المتشابهة.",
      relatedCta: "استكشف الدورة",
    },
  }[locale];

  const localizedTitle = resolveLocalizedInlineText(course.title, locale);
  const localizedDescription = resolveLocalizedRichText(
    course.rawDescription || course.description,
    locale
  );
  const courseJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: localizedTitle,
    description: localizedDescription,
    url: `${siteConfig.url}${locale === "en" ? "" : `/locale/${locale}`}/courses/${course.slug}`,
    inLanguage: locale,
    provider: {
      "@type": "EducationalOrganization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteConfig.url,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Courses",
        item: `${siteConfig.url}/courses`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: localizedTitle,
        item: `${siteConfig.url}/courses/${course.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Section className={styles.hero}>
        <Container className={styles.heroGrid}>
          <div className={styles.copy}>
            <Badge variant="gold">
              {resolveLocalizedInlineText(course.category, locale) || course.category}
            </Badge>
            <h1>{resolveLocalizedInlineText(course.title, locale)}</h1>
            <p>{resolveLocalizedRichText(course.rawDescription || course.description, locale)}</p>
            <div className={styles.meta}>
              <span>{course.duration}</span>
              <span>
                {course.lessons} {locale === "ur" ? "اسباق" : locale === "ar" ? "دروس" : "lessons"}
              </span>
              <span>{course.language.split(/[^A-Za-z]+/).filter(Boolean).join(" / ")}</span>
              <span>{course.level}</span>
            </div>
            <div className={styles.actions}>
              <EnrollmentButton
                courseSlug={course.slug}
              />
              <Button
                href={buildCourseWhatsAppUrl(resolveLocalizedInlineText(course.title, "en"))}
                variant="secondary"
              >
                {locale === "ur"
                  ? "واٹس ایپ پر داخلہ لیں"
                  : locale === "ar"
                    ? "التسجيل عبر واتساب"
                    : "Enroll via WhatsApp"}
              </Button>
              <Button href="/courses" variant="outline">
                {copy.back}
              </Button>
            </div>
          </div>

          <div className={styles.sidebar}>
            <div className={`${styles.sidebarCard} ${styles.coverCard}`}>
              <Image
                src={getCourseImagePath(course.banner)}
                alt={resolveLocalizedInlineText(course.title, locale)}
                width={900}
                height={620}
                sizes="(max-width: 960px) calc(100vw - 32px), 420px"
                priority
                className={styles.coverImage}
              />
            </div>

            <div className={styles.sidebarCard}>
              <span className={styles.sidebarLabel}>{copy.instructor}</span>
              <strong>{course.teacher.name}</strong>
              <p>{course.teacher.designation}</p>
            </div>
            <div className={styles.sidebarCard}>
              <span className={styles.sidebarLabel}>{copy.outcomes}</span>
              <ul>
                {course.outcomes.map((item) => (
                  <li key={item}>{resolveLocalizedRichText(item, locale) || item}</li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </Section>

      <Section variant="white">
        <Container className={styles.contentGrid}>
          <div id="curriculum">
            <SectionTitle
              eyebrow={copy.curriculumEyebrow}
              title={copy.curriculumTitle}
              description={copy.curriculumDescription}
              align="left"
            />

            {infoGridItems.length > 0 ? (
              <dl className={styles.detailInfoGrid}>
                {infoGridItems.map((item) => (
                  <div key={item.label} className={styles.detailInfoCard}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            <div className={styles.moduleGrid}>
              {modules.map((mod, idx) => (
                <div key={mod.id || idx} className={styles.moduleCard}>
                  <div className={styles.moduleHeader}>
                    <span className={styles.moduleBadge}>
                      {locale === "ur"
                        ? `ماڈیول ${idx + 1}`
                        : locale === "ar"
                          ? `الوحدة ${idx + 1}`
                          : `Module ${idx + 1}`}
                    </span>
                    <h3>{mod.title}</h3>
                  </div>
                  {mod.description ? (
                    <p className={styles.moduleDescription}>{mod.description}</p>
                  ) : null}
                  <ul className={styles.moduleTopics}>
                    {mod.topics.map((topic, tIdx) => (
                      <li key={`${mod.id}-${tIdx}`}>{topic}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div>
            <SectionTitle
              eyebrow={copy.requirementsEyebrow}
              title={copy.requirementsTitle}
              description={copy.requirementsDescription}
              align="left"
            />
            <div className={styles.requirements}>
              {course.requirements.map((item) => (
                <div key={item} className={styles.listItem}>
                  {resolveLocalizedRichText(item, locale) || item}
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <Section variant="white">
        <Container>
          <SectionTitle
            eyebrow={locale === "ur" ? "سوالات" : locale === "ar" ? "الأسئلة الشائعة" : "Course FAQs"}
            title={
              locale === "ur"
                ? "اس کورس کے بارے میں عام سوالات"
                : locale === "ar"
                  ? "أسئلة شائعة حول هذه الدورة"
                  : "Frequently asked questions about this course"
            }
            description={
              locale === "ur"
                ? "کلاسز، شیڈول، اور داخلے کے حوالے سے اہم معلومات۔"
                : locale === "ar"
                  ? "معلومات واضحة حول الحصص المباشرة والجدولة والتسجيل."
                  : "Helpful details on live class format, timezone scheduling, and enrollment."
            }
            align="left"
          />
          <div className={styles.listGrid}>
            <div className={styles.listItem}>
              <strong>
                {locale === "ur"
                  ? "کیا کلاسز لائیو ہوتی ہیں؟"
                  : locale === "ar"
                    ? "هل الدروس مباشرة؟"
                    : "Are classes taught live with a teacher?"}
              </strong>
              <p style={{ margin: "6px 0 0", color: "var(--color-text-muted)" }}>
                {locale === "ur"
                  ? "جی ہاں، تمام کورسز استاد کی براہ راست رہنمائی میں لائیو پڑھائے جاتے ہیں۔"
                  : locale === "ar"
                    ? "نعم، تُقدَّم جميع الحصص مباشرة مع متابعة المعلم وتصحيح التلاوة."
                    : "Yes, sessions are conducted live with direct teacher guidance and recitation feedback."}
              </p>
            </div>
            <div className={styles.listItem}>
              <strong>
                {locale === "ur"
                  ? "کیا میرے ملک کے وقت کے مطابق شیڈول مل سکتا ہے؟"
                  : locale === "ar"
                    ? "هل تتوفر مواعيد حسب منطقتي الزمنية؟"
                    : "Can I schedule around my local timezone?"}
              </strong>
              <p style={{ margin: "6px 0 0", color: "var(--color-text-muted)" }}>
                {locale === "ur"
                  ? "جی ہاں، پاکستان، امریکہ، برطانیہ، کینیڈا، آسٹریلیا اور خلیجی ممالک کے لیے اوقات دستیاب ہیں۔"
                  : locale === "ar"
                    ? "نعم، تتوفر مواعيد لباكستان والخليج وأوروبا وأمريكا وأستراليا."
                    : "Yes, flexible slots are coordinated for Pakistan, USA, UK, Canada, Australia, and GCC timezones."}
              </p>
            </div>
            <div className={styles.listItem}>
              <strong>
                {locale === "ur"
                  ? "داخلے سے پہلے رہنمائی کیسے حاصل کریں؟"
                  : locale === "ar"
                    ? "كيف أبدأ قبل التسجيل الكامل؟"
                    : "How do I get placement guidance before enrolling?"}
              </strong>
              <p style={{ margin: "6px 0 0", color: "var(--color-text-muted)" }}>
                {locale === "ur"
                  ? "آپ آن لائن داخلہ فارم یا عالمی ٹائم زون صفحہ کے ذریعے رہنمائی حاصل کر سکتے ہیں۔"
                  : locale === "ar"
                    ? "يمكنك التقديم عبر صفحة القبول أو مراجعة أوقات المناطق الزمنية."
                    : "Submit an inquiry on the Admission page or review timezone availability on Global Timezones."}
              </p>
            </div>
          </div>
        </Container>
      </Section>

      <Section>
        <Container>
          <SectionTitle
            eyebrow={copy.relatedEyebrow}
            title={copy.relatedTitle}
            description={copy.relatedDescription}
          />
          <div className={styles.relatedGrid}>
            {relatedCourses.map((item) => (
              <div key={item.id} className={styles.relatedCard}>
                <Image
                  src={getCourseImagePath(item.thumbnail)}
                  alt={resolveLocalizedInlineText(item.title, locale)}
                  width={640}
                  height={380}
                  className={styles.relatedImage}
                />
                <h3>{resolveLocalizedInlineText(item.title, locale)}</h3>
                <p>{resolveLocalizedRichText(item.rawDescription || item.shortDescription, locale)}</p>
                <Link href={`/courses/${item.slug}`}>{copy.relatedCta}</Link>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
