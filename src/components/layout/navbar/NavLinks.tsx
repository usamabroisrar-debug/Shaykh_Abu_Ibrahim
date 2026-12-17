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
    courses: string;
    articles: string;
    about: string;
    contact: string;
  }
> = {
  en: {
    home: "Home",
    courses: "Courses",
    articles: "Articles",
    about: "About",
    contact: "Contact",
  },
  ur: {
    home: "ہوم",
    courses: "کورسز",
    articles: "مضامین",
    about: "تعارف",
    contact: "رابطہ",
  },
  ar: {
    home: "الرئيسية",
    courses: "الدورات",
    articles: "المقالات",
    about: "من نحن",
    contact: "تواصل",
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

      <div className={styles.dropdown}>
        <Link href="/courses" className={styles.dropdownButton}>
          {copy.courses || content.nav.courses} <ChevronDown size={15} />
        </Link>

        <MegaMenu locale={locale} />
      </div>

      <Link
        href={locale === "ur" ? "/blog?lang=ur" : "/blog"}
        className={styles.link}
      >
        {copy.articles}
      </Link>
      <Link href="/about" className={styles.link}>
        {copy.about}
      </Link>
      <Link href="/contact" className={styles.link}>
        {copy.contact}
      </Link>
    </nav>
  );
}
