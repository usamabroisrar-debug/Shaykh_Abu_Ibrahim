import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/lib/metadata";
import { type SiteLocale } from "@/lib/locale";
import { HomePageContent } from "@/app/(public)/page";
import { AdmissionPageContent } from "@/app/(public)/admission/page";
import { DisclaimerContent } from "@/app/(public)/disclaimer/page";
import { PrivacyPolicyContent } from "@/app/(public)/privacy-policy/page";
import { TermsContent } from "@/app/(public)/terms/page";
import { AboutPage } from "@/components/public/about/AboutPage";
import { BlogDetailPage } from "@/components/public/blog/BlogDetailPage";
import { BlogPage } from "@/components/public/blog/BlogPage";
import { BookDetailPage } from "@/components/public/books/BookDetailPage";
import { BooksPage } from "@/components/public/books/BooksPage";
import { ContactPage } from "@/components/public/contact/ContactPage";
import { DailyReminderDetailPage } from "@/components/public/reminders/DailyReminderDetailPage";
import { DailyRemindersArchivePage } from "@/components/public/reminders/DailyRemindersArchivePage";
import { CourseDetailPage } from "@/components/public/courses/CourseDetailPage";
import { CoursesPage } from "@/components/public/courses/CoursesPage";
import { TeacherDetailPage } from "@/components/public/teachers/TeacherDetailPage";
import { TeachersPage } from "@/components/public/teachers/TeachersPage";
export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug?: string[] }>;
}): Promise<Metadata> {
  const { locale, slug = [] } = await params;
  if (locale !== "ur" && locale !== "ar") {
    return buildMetadata({
      title: siteConfig.name,
      description: siteConfig.description,
      path: "/",
    });
  }

  const resolvedLocale: "ur" | "ar" = locale;
  const subPath = slug.length > 0 ? `/${slug.join("/")}` : "";
  const canonicalPath = `/locale/${resolvedLocale}${subPath}`;
  const defaultMeta = {
    ur: {
      brand: "شیخ ابو ابراہیم اسلامک اکیڈمی",
      description:
        "قرآن، تجوید، حفظ، تفسیر، حدیث، فقہ اور عربی زبان کی مستند آن لائن اسلامی تعلیم۔",
    },
    ar: {
      brand: "أكاديمية الشيخ أبو إبراهيم الإسلامية",
      description:
        "تعليم إسلامي أصيل عبر الإنترنت في القرآن والتجويد والحفظ والتفسير والحديث والفقه واللغة العربية.",
    },
  }[resolvedLocale];
  const sectionTitles: Record<string, { ur: string; ar: string }> = {
    courses: { ur: "اسلامی کورسز", ar: "الدورات الإسلامية" },
    teachers: { ur: "اساتذہ", ar: "المعلمون" },
    books: { ur: "اسلامی کتب", ar: "الكتب الإسلامية" },
    blog: { ur: "اسلامی مضامین", ar: "المقالات الإسلامية" },
    "daily-reminders": { ur: "روزانہ یاددہانیاں", ar: "التذكيرات اليومية" },
    about: { ur: "تعارف اکیڈمی", ar: "من نحن" },
    admission: { ur: "آن لائن داخلہ", ar: "القبول والتسجيل" },
    contact: { ur: "رابطہ", ar: "تواصل معنا" },
  };
  const sectionKey = slug[0] || "";
  const sectionTitle = sectionTitles[sectionKey]?.[resolvedLocale];

  return buildMetadata({
    title: sectionTitle ? `${sectionTitle} | ${defaultMeta.brand}` : defaultMeta.brand,
    description: defaultMeta.description,
    path: canonicalPath,
    locale: resolvedLocale,
    languages: {
      en: `${siteConfig.url}${subPath || "/"}`,
      ur: `${siteConfig.url}/locale/ur${subPath}`,
      ar: `${siteConfig.url}/locale/ar${subPath}`,
      "x-default": `${siteConfig.url}${subPath || "/"}`,
    },
  });
}

export default async function LocalizedPublicRoute({
  params,
}: {
  params: Promise<{ locale: string; slug?: string[] }>;
}) {
  const { locale, slug = [] } = await params;

  if (locale !== "ur" && locale !== "ar") {
    notFound();
  }

  const resolvedLocale = locale as SiteLocale;
  const [section, itemSlug] = slug;
  let content: React.ReactNode = null;

  if (!section) {
    content = <HomePageContent locale={resolvedLocale} />;
  } else if (slug.length === 1) {
    switch (section) {
      case "about":
        content = <AboutPage locale={resolvedLocale} />;
        break;
      case "courses":
        content = <CoursesPage locale={resolvedLocale} />;
        break;
      case "teachers":
        content = <TeachersPage locale={resolvedLocale} />;
        break;
      case "books":
        content = <BooksPage locale={resolvedLocale} />;
        break;
      case "blog":
        content = <BlogPage locale={resolvedLocale} />;
        break;
      case "daily-reminders":
        content = <DailyRemindersArchivePage locale={resolvedLocale} />;
        break;
      case "admission":
        content = <AdmissionPageContent locale={resolvedLocale} />;
        break;
      case "contact":
        content = <ContactPage locale={resolvedLocale} />;
        break;
      case "privacy-policy":
        content = <PrivacyPolicyContent locale={resolvedLocale} />;
        break;
      case "disclaimer":
        content = <DisclaimerContent locale={resolvedLocale} />;
        break;
      case "terms":
        content = <TermsContent locale={resolvedLocale} />;
        break;
      default:
        notFound();
    }
  } else if (slug.length === 2 && itemSlug) {
    switch (section) {
      case "courses":
        content = <CourseDetailPage slug={itemSlug} locale={resolvedLocale} />;
        break;
      case "teachers":
        content = <TeacherDetailPage slug={itemSlug} locale={resolvedLocale} />;
        break;
      case "books":
        content = <BookDetailPage slug={itemSlug} locale={resolvedLocale} />;
        break;
      case "blog":
        content = <BlogDetailPage slug={itemSlug} locale={resolvedLocale} />;
        break;
      case "daily-reminders":
        content = <DailyReminderDetailPage slug={itemSlug} locale={resolvedLocale} />;
        break;
      default:
        notFound();
    }
  } else {
    notFound();
  }

  return (
    <div dir="rtl" lang={resolvedLocale}>
      {content}
    </div>
  );
}
