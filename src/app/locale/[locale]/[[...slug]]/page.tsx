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

  if (!section) {
    return <HomePageContent locale={resolvedLocale} />;
  }

  if (slug.length === 1) {
    switch (section) {
      case "about":
        return <AboutPage locale={resolvedLocale} />;
      case "courses":
        return <CoursesPage locale={resolvedLocale} />;
      case "teachers":
        return <TeachersPage locale={resolvedLocale} />;
      case "books":
        return <BooksPage locale={resolvedLocale} />;
      case "blog":
        return <BlogPage locale={resolvedLocale} />;
      case "admission":
        return <AdmissionPageContent locale={resolvedLocale} />;
      case "contact":
        return <ContactPage locale={resolvedLocale} />;
      case "privacy-policy":
        return <PrivacyPolicyContent locale={resolvedLocale} />;
      case "disclaimer":
        return <DisclaimerContent locale={resolvedLocale} />;
      case "terms":
        return <TermsContent locale={resolvedLocale} />;
      default:
        notFound();
    }
  }

  if (slug.length === 2 && itemSlug) {
    switch (section) {
      case "courses":
        return <CourseDetailPage slug={itemSlug} locale={resolvedLocale} />;
      case "teachers":
        return <TeacherDetailPage slug={itemSlug} locale={resolvedLocale} />;
      case "books":
        return <BookDetailPage slug={itemSlug} locale={resolvedLocale} />;
      case "blog":
        return <BlogDetailPage slug={itemSlug} locale={resolvedLocale} />;
      default:
        notFound();
    }
  }

  notFound();
}
