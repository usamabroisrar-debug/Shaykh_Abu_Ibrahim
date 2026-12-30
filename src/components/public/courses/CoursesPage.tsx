import { Container, Section } from "@/components/shared";
import { PageHero } from "@/components/public/PageHero/PageHero";
import type { SiteLocale } from "@/lib/locale";
import { getPublicCourses } from "@/services/course/course.service";
import { CoursesCatalogClient } from "./CoursesCatalogClient";

export async function CoursesPage({ locale = "en" }: { locale?: SiteLocale }) {
  const courses = await getPublicCourses();

  const preferredOrder = ["Qaida", "Nazra", "Hifz"];
  const qaidaCourses = courses.filter((c) => c.category === "Qaida");
  const qaidaFoundation = qaidaCourses.find(
    (c) => c.slug === "qaida-foundation-program" || /qaida\s*foundation/i.test(String(c.title))
  );
  const qaidaOthers = qaidaCourses.filter((c) => c.id !== qaidaFoundation?.id);

  const ordered: typeof courses = [];
  ordered.push(...qaidaOthers);
  if (qaidaFoundation) ordered.push(qaidaFoundation);

  for (const cat of preferredOrder.filter((p) => p !== "Qaida")) {
    ordered.push(...courses.filter((c) => c.category === cat));
  }

  const rest = courses.filter((c) => !ordered.find((o) => o.id === c.id));
  const orderedCourses = [...ordered, ...rest];

  const copy = {
    en: {
      eyebrow: "Academic Programs",
      title: "Quran & Islamic Studies Courses",
      description:
        "Structured one-on-one and guided online programs in Qaida, Nazra, Tajweed, Hifz, Translation, Tafseer, Hadith, Fiqh, and Dars-e-Nizami.",
      primaryCta: "Apply For Admission",
    },
    ur: {
      eyebrow: "تعلیمی پروگرام",
      title: "قرآن اور اسلامی علوم کے کورسز",
      description:
        "قاعدہ، ناظرہ، تجوید، حفظ، ترجمہ، تفسیر، حدیث، فقہ اور درسِ نظامی کے منظم اور رہنمائی والے آن لائن پروگرام۔",
      primaryCta: "داخلے کے لیے اپلائی کریں",
    },
    ar: {
      eyebrow: "البرامج الأكاديمية",
      title: "دورات القرآن والدراسات الإسلامية",
      description:
        "برامج إلكترونية منظمة بإشراف المعلمين في القاعدة والنظر والتجويد والحفظ والترجمة والتفسير والحديث والفقه ودرس نظامي.",
      primaryCta: "قدّم للقبول",
    },
  }[locale];

  return (
    <>
      <PageHero
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        primaryCta={{ label: copy.primaryCta, href: "/admission" }}
      />

      <Section variant="white">
        <Container>
          <CoursesCatalogClient courses={orderedCourses} locale={locale} />
        </Container>
      </Section>
    </>
  );
}
