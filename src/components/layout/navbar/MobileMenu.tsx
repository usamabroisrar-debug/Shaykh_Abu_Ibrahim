"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getLocaleContent, type SiteLocale } from "@/lib/locale";
import styles from "./MobileMenu.module.css";

type MobileMenuProps = {
  locale: SiteLocale;
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  subtitle?: string;
  logoSrc?: string;
  whatsappHref?: string;
};

const mobileCopyByLocale: Record<
  SiteLocale,
  {
    home: string;
    urduArticles: string;
    englishArticles: string;
    courses: string;
    askQuestion: string;
    about: string;
    books: string;
    admission: string;
    login: string;
    whatsapp: string;
    closeMenu: string;
  }
> = {
  en: {
    home: "Home",
    urduArticles: "Urdu Articles",
    englishArticles: "English Articles",
    courses: "Online Courses",
    askQuestion: "Ask a Question",
    about: "About",
    books: "Books",
    admission: "Admission",
    login: "Login",
    whatsapp: `WhatsApp (${siteConfig.whatsappDisplay})`,
    closeMenu: "Close navigation menu",
  },
  ur: {
    home: "ہوم",
    urduArticles: "اردو مضامین",
    englishArticles: "انگریزی مضامین",
    courses: "آن لائن کورسز",
    askQuestion: "سوال پوچھیں",
    about: "تعارف",
    books: "کتب",
    admission: "داخلہ",
    login: "لاگ اِن",
    whatsapp: `واٹس ایپ (${siteConfig.whatsappDisplay})`,
    closeMenu: "مینو بند کریں",
  },
  ar: {
    home: "الرئيسية",
    urduArticles: "مقالات أردو",
    englishArticles: "مقالات إنجليزية",
    courses: "الدورات",
    askQuestion: "اسأل سؤالاً",
    about: "من نحن",
    books: "الكتب",
    admission: "القبول",
    login: "تسجيل الدخول",
    whatsapp: `واتساب (${siteConfig.whatsappDisplay})`,
    closeMenu: "إغلاق القائمة",
  },
};

export function MobileMenu({
  locale,
  isOpen,
  onClose,
  brandName = siteConfig.name,
  subtitle,
  logoSrc = "/images/logo-transparent.webp",
  whatsappHref = siteConfig.socials.whatsappChat,
}: MobileMenuProps) {
  const content = getLocaleContent(locale);
  const copy = mobileCopyByLocale[locale];
  const links = [
    { label: copy.home, href: "/" },
    { label: copy.urduArticles, href: "/blog?lang=ur" },
    { label: copy.englishArticles, href: "/blog?lang=en" },
    { label: copy.courses, href: "/courses" },
    { label: copy.askQuestion, href: "/#ask-question" },
    { label: copy.about, href: "/about" },
    { label: copy.books, href: "/books" },
    { label: copy.admission, href: "/admission" },
    { label: copy.login, href: "/login" },
  ];

  return (
    <div
      className={`${styles.overlay} ${isOpen ? styles.open : ""}`}
      aria-hidden={!isOpen}
    >
      <button
        type="button"
        className={styles.backdrop}
        onClick={onClose}
        aria-label={copy.closeMenu}
        tabIndex={isOpen ? 0 : -1}
      />

      <aside className={styles.drawer}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Image
              src={logoSrc}
              alt={brandName}
              width={48}
              height={48}
              sizes="48px"
              style={{ objectFit: "contain" }}
            />
            <div>
              <strong>{brandName}</strong>
              <span>{subtitle || content.subtitle}</span>
            </div>
          </div>

          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label={copy.closeMenu}
            tabIndex={isOpen ? 0 : -1}
          >
            <X size={22} />
          </button>
        </div>

        <nav className={styles.links} aria-label="Mobile navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onClose}
              tabIndex={isOpen ? 0 : -1}
            >
              {link.label}
            </Link>
          ))}
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            tabIndex={isOpen ? 0 : -1}
          >
            {copy.whatsapp}
          </a>
        </nav>
      </aside>
    </div>
  );
}
