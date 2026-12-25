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
    about: string;
    courses: string;
    articles: string;
    dailyReminders: string;
    books: string;
    contact: string;
  }
> = {
  en: {
    home: "Home",
    about: "About",
    courses: "Courses",
    articles: "Articles",
    dailyReminders: "Daily Reminders",
    books: "Books",
    contact: "Contact",
  },
  ur: {
    home: "ہوم",
    about: "تعارف",
    courses: "کورسز",
    articles: "مضامین",
    dailyReminders: "روزانہ یاددہانیاں",
    books: "کتب",
    contact: "رابطہ",
  },
  ar: {
    home: "الرئيسية",
    about: "من نحن",
    courses: "الدورات",
    articles: "المقالات",
    dailyReminders: "التذكيرات اليومية",
    books: "الكتب",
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

      <Link href="/about" className={styles.link}>
        {copy.about}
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

      <Link href="/daily-reminders" className={styles.link}>
        {copy.dailyReminders}
      </Link>

      <Link href="/books" className={styles.link}>
        {copy.books}
      </Link>

      <Link href="/contact" className={styles.link}>
        {copy.contact}
      </Link>
    </nav>
  );
}
