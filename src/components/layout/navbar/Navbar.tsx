"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu, UserRound } from "lucide-react";
import { useState } from "react";
import { siteConfig } from "@/config/site";
import { getLocaleContent, type SiteLocale } from "@/lib/locale";
import type { SiteTheme } from "@/lib/theme";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LanguageSwitcher } from "@/components/layout/localeBar/LanguageSwitcher";
import styles from "./Navbar.module.css";
import { NavLinks } from "./NavLinks";
import { SearchBox } from "./SearchBox";
import { MobileMenu } from "./MobileMenu";

type NavbarProps = {
  locale: SiteLocale;
  theme: SiteTheme;
  brandName?: string;
  subtitle?: string;
  logoSrc?: string;
  whatsappHref?: string;
};

const whatsappCtaLabel: Record<SiteLocale, string> = {
  en: "WhatsApp",
  ur: "واٹس ایپ",
  ar: "واتساب",
};

export function Navbar({
  locale,
  theme,
  brandName = siteConfig.name,
  subtitle,
  logoSrc = "/images/logo-transparent.webp",
  whatsappHref = siteConfig.socials.whatsappChat,
}: NavbarProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const content = getLocaleContent(locale);

  return (
    <>
      <header className={styles.navbar}>
        <div className={styles.container}>
          <Link href="/" className={styles.logoWrap}>
            <Image
              src={logoSrc}
              alt={brandName}
              width={54}
              height={54}
              sizes="54px"
              className={styles.logo}
            />

            <div>
              <span className={styles.logoTitle}>{brandName}</span>
              <p className={styles.logoText}>{subtitle || content.subtitle}</p>
            </div>
          </Link>

          <NavLinks locale={locale} />

          <div className={styles.actions}>
            <SearchBox locale={locale} />

            <LanguageSwitcher
              activeLocale={locale}
              labels={{
                en: getLocaleContent("en").nativeLabel,
                ur: getLocaleContent("ur").nativeLabel,
                ar: getLocaleContent("ar").nativeLabel,
              }}
            />

            <ThemeToggle activeTheme={theme} className={styles.themeToggle} />

            <Link
              href="/login"
              className={styles.loginButton}
              aria-label={content.nav.login}
              title={content.nav.login}
            >
              <UserRound size={17} aria-hidden="true" />
              <span className={styles.loginLabel}>{content.nav.login}</span>
            </Link>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.admissionButton}
              aria-label={`${whatsappCtaLabel[locale]} ${siteConfig.whatsappDisplay}`}
              title={`${whatsappCtaLabel[locale]} (${siteConfig.whatsappDisplay})`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.05c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.69-.17 1.37z" />
              </svg>
              <span className={styles.admissionLabel}>{whatsappCtaLabel[locale]}</span>
            </a>

            <button
              type="button"
              className={styles.menuButton}
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={isMobileOpen}
            >
              <Menu size={24} />
            </button>
          </div>
        </div>
      </header>

      <MobileMenu
        locale={locale}
        isOpen={isMobileOpen}
        onClose={() => setIsMobileOpen(false)}
        brandName={brandName}
        subtitle={subtitle}
        logoSrc={logoSrc}
        whatsappHref={whatsappHref}
      />
    </>
  );
}
