"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu, MessageCircle, UserRound } from "lucide-react";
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
            >
              <MessageCircle size={17} aria-hidden="true" />
              <span>{whatsappCtaLabel[locale]}</span>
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
