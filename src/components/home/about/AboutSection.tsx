import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, Section } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import {
  resolveCmsText,
  type HomepageCmsConfig,
} from "@/services/settings/homepage-cms.service";
import styles from "./AboutSection.module.css";

type AboutSectionProps = {
  locale: SiteLocale;
  about: HomepageCmsConfig["about"];
  sectionHeading?: HomepageCmsConfig["about"]["heading"];
  sectionDescription?: HomepageCmsConfig["about"]["intro"];
};

const eyebrowByLocale: Record<SiteLocale, string> = {
  en: "About The Academy",
  ur: "تعارفِ اکیڈمی",
  ar: "عن الأكاديمية",
};

export function AboutSection({
  locale,
  about,
  sectionHeading,
  sectionDescription,
}: AboutSectionProps) {
  const heading = resolveCmsText(sectionHeading || about.heading, locale);
  const intro = resolveCmsText(sectionDescription || about.intro, locale);
  const ctaLabel = resolveCmsText(about.ctaLabel, locale, "Learn More");
  const portraitAlt = resolveCmsText(about.portraitAlt, locale, "Shaykh Abu Ibrahim");

  return (
    <Section variant="white" className={styles.section}>
      <Container>
        <div className={styles.editorialGrid}>
          <div className={styles.portraitColumn}>
            <div className={styles.portraitFrame}>
              <Image
                src={about.portraitSrc || "/images/logo-transparent.webp"}
                alt={portraitAlt}
                width={360}
                height={360}
                sizes="(max-width: 768px) 220px, 320px"
                className={styles.portraitImage}
              />
            </div>
          </div>

          <div className={styles.contentColumn}>
            <span className={styles.eyebrow}>{eyebrowByLocale[locale]}</span>
            <h2 className={styles.heading}>{heading}</h2>
            <p className={styles.intro}>{intro}</p>
            <div className={styles.actions}>
              <Link href={about.ctaHref || "/about"} className={styles.ctaLink}>
                <span>{ctaLabel}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
