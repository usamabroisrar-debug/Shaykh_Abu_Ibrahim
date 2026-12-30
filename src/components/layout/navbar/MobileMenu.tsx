"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { X } from "lucide-react";
import { siteConfig } from "@/config/site";
import {
  getLocaleContent,
  localeCookieName,
  supportedLocales,
  type SiteLocale,
} from "@/lib/locale";
import styles from "./MobileMenu.module.css";

function applySiteLocalePreference(nextLocale: SiteLocale) {
  document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = nextLocale;
  document.documentElement.dir =
    nextLocale === "ur" || nextLocale === "ar" ? "rtl" : "ltr";
  document.body.dataset.locale = nextLocale;
}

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
    dailyReminders: string;
    books: string;
    contact: string;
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
    dailyReminders: "Daily Reminders",
    books: "Books",
    contact: "Contact",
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
    dailyReminders: "روزانہ یاددہانیاں",
    books: "کتب",
    contact: "رابطہ",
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
    dailyReminders: "التذكيرات اليومية",
    books: "الكتب",
    contact: "تواصل",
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
  const router = useRouter();
  const [, startTransition] = useTransition();
  const content = getLocaleContent(locale);
  const copy = mobileCopyByLocale[locale];

  useEffect(() => {
    if (!isOpen) return;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overscrollBehavior = "none";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      body.style.overscrollBehavior = prevBodyOverscroll;
      window.scrollTo(0, scrollY);
    };
  }, [isOpen, onClose]);

  function handleLocaleChange(nextLocale: SiteLocale) {
    if (nextLocale === locale) {
      return;
    }

    applySiteLocalePreference(nextLocale);

    startTransition(() => {
      router.refresh();
    });
  }

  const links = [
    { label: copy.home, href: "/" },
    { label: copy.about, href: "/about" },
    { label: copy.courses, href: "/courses" },
    { label: copy.urduArticles, href: "/blog?lang=ur" },
    { label: copy.englishArticles, href: "/blog?lang=en" },
    { label: copy.dailyReminders, href: "/daily-reminders" },
    { label: copy.books, href: "/books" },
    { label: copy.contact, href: "/contact" },
    { label: copy.askQuestion, href: "/#ask-question" },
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

        <div className={styles.localeRow} role="group" aria-label="Language switcher">
          {supportedLocales.map((loc) => {
            const locContent = getLocaleContent(loc);
            const isActive = loc === locale;
            return (
              <button
                key={loc}
                type="button"
                className={`${styles.localeBtn} ${isActive ? styles.localeBtnActive : ""}`}
                onClick={() => handleLocaleChange(loc)}
                aria-pressed={isActive}
                tabIndex={isOpen ? 0 : -1}
              >
                {locContent.nativeLabel}
              </button>
            );
          })}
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
