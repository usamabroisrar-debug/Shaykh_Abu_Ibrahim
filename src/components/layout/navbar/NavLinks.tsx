"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { getLocaleContent, type SiteLocale } from "@/lib/locale";
import styles from "./NavLinks.module.css";
import { MegaMenu } from "./MegaMenu";

type NavLinksProps = {
  locale: SiteLocale;
};

const navLabelsByLocale: Record<
  SiteLocale,
  {
    home: string;
    urduArticles: string;
    englishArticles: string;
    courses: string;
    askQuestion: string;
    about: string;
  }
> = {
  en: {
    home: "Home",
    urduArticles: "Urdu Articles",
    englishArticles: "English Articles",
    courses: "Online Courses",
    askQuestion: "Ask a Question",
    about: "About",
  },
  ur: {
    home: "ہوم",
    urduArticles: "اردو مضامین",
    englishArticles: "انگریزی مضامین",
    courses: "آن لائن کورسز",
    askQuestion: "سوال پوچھیں",
    about: "تعارف",
  },
  ar: {
    home: "الرئيسية",
    urduArticles: "مقالات أردو",
    englishArticles: "مقالات إنجليزية",
    courses: "الدورات",
    askQuestion: "اسأل سؤالاً",
    about: "من نحن",
  },
};

export function NavLinks({ locale }: NavLinksProps) {
  const copy = navLabelsByLocale[locale];
  const content = getLocaleContent(locale);

  return (
    <nav className={styles.nav} aria-label="Primary navigation">
      <Link href="/" className={styles.link}>
        {copy.home}
      </Link>
      <Link href="/blog?lang=ur" className={styles.link}>
        {copy.urduArticles}
      </Link>
      <Link href="/blog?lang=en" className={styles.link}>
        {copy.englishArticles}
      </Link>

      <div className={styles.dropdown}>
        <Link href="/courses" className={styles.dropdownButton}>
          {copy.courses || content.nav.courses} <ChevronDown size={15} />
        </Link>

        <MegaMenu locale={locale} />
      </div>

      <Link href="/#ask-question" className={styles.link}>
        {copy.askQuestion}
      </Link>
      <Link href="/about" className={styles.link}>
        {copy.about}
      </Link>
    </nav>
  );
}
