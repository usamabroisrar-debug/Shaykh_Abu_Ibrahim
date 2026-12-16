import { notFound } from "next/navigation";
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
import { CourseDetailPage } from "@/components/public/courses/CourseDetailPage";
import { CoursesPage } from "@/components/public/courses/CoursesPage";
import { TeacherDetailPage } from "@/components/public/teachers/TeacherDetailPage";
import { TeachersPage } from "@/components/public/teachers/TeachersPage";
import type { SiteLocale } from "@/lib/locale";

export const revalidate = 300;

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
