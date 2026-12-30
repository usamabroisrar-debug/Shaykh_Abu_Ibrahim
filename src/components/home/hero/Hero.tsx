import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { SiteLocale } from "@/lib/locale";
import {
  getPublishedHomepageCms,
  resolveCmsText,
  type HomepageCmsConfig,
} from "@/services/settings/homepage-cms.service";
import { getLocalizedHomepageHeroSettings } from "@/services/settings/site-settings.service";
import styles from "./Hero.module.css";

export async function Hero({
  locale = "en",
  cmsHero,
}: {
  locale?: SiteLocale;
  cmsHero?: HomepageCmsConfig["hero"];
}) {
  const [heroCfg, legacyHero] = await Promise.all([
    cmsHero ? Promise.resolve(cmsHero) : getPublishedHomepageCms().then((c) => c.hero),
    getLocalizedHomepageHeroSettings(locale),
  ]);

  const badge = resolveCmsText(heroCfg.badge, locale, legacyHero.badge);
  const title = resolveCmsText(heroCfg.title, locale, legacyHero.title);
  const description = resolveCmsText(heroCfg.description, locale, legacyHero.description);
  const introNote = resolveCmsText(heroCfg.introNote, locale);
  const primaryLabel = resolveCmsText(heroCfg.primaryCtaLabel, locale, legacyHero.secondaryAction);
  const primaryHref = heroCfg.primaryCtaHref || "/courses";
  const secondaryLabel = resolveCmsText(heroCfg.secondaryCtaLabel, locale, legacyHero.primaryAction);
  const secondaryHref = heroCfg.secondaryCtaHref || "/admission";
  const imageSrc = heroCfg.imageSrc || legacyHero.imageSrc || "/images/hero.webp";
  const imageAlt = resolveCmsText(heroCfg.imageAlt, locale, legacyHero.imageAlt);
  const objectPosition =
    heroCfg.imagePosition === "top"
      ? "center top"
      : heroCfg.imagePosition === "bottom"
        ? "center bottom"
        : "center center";

  return (
    <section className={styles.hero}>
      <div className={styles.patternLayer} />

      <div className={styles.container}>
        <div className={styles.content}>
          <span className={styles.badge}>{badge}</span>

          <h1 className={styles.title}>{title}</h1>

          <p className={styles.description}>{description}</p>
          {introNote ? (
            <p className={styles.introNote} style={{ marginTop: "8px", fontSize: "0.88rem", opacity: 0.9 }}>
              {introNote}
            </p>
          ) : null}

          <div className={styles.actions}>
            <Link href={primaryHref} className={styles.primaryButton}>
              {primaryLabel}
              <ArrowRight size={18} />
            </Link>

            <Link href={secondaryHref} className={styles.secondaryButton}>
              {secondaryLabel}
            </Link>
          </div>

          <div className={styles.trustRow}>
            <div className={styles.trustItem}>
              <CheckCircle2 size={17} />
              <span>{legacyHero.curriculum}</span>
            </div>
            <div className={styles.trustItem}>
              <CheckCircle2 size={17} />
              <span>{legacyHero.teachers}</span>
            </div>
          </div>
        </div>

        <div className={styles.visual}>
          <div className={styles.visualFrame}>
            <Image
              src={imageSrc}
              alt={imageAlt}
              width={820}
              height={620}
              sizes="(max-width: 960px) calc(100vw - 32px), 46vw"
              priority
              fetchPriority="high"
              className={styles.heroImage}
              style={{ objectPosition }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
