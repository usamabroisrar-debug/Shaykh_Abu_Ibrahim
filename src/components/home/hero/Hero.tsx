import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { SiteLocale } from "@/lib/locale";
import { getLocalizedHomepageHeroSettings } from "@/services/settings/site-settings.service";
import styles from "./Hero.module.css";

export async function Hero({ locale = "en" }: { locale?: SiteLocale }) {
  const content = await getLocalizedHomepageHeroSettings(locale);

  return (
    <section className={styles.hero}>
      <div className={styles.patternLayer} />

      <div className={styles.container}>
        <div className={styles.content}>
          <span className={styles.badge}>{content.badge}</span>

          <h1 className={styles.title}>{content.title}</h1>

          <p className={styles.description}>{content.description}</p>

          <div className={styles.actions}>
            <Link href="/courses" className={styles.primaryButton}>
              {content.secondaryAction}
              <ArrowRight size={18} />
            </Link>

            <Link href="/admission" className={styles.secondaryButton}>
              {content.primaryAction}
            </Link>
          </div>

          <div className={styles.trustRow}>
            <div className={styles.trustItem}>
              <CheckCircle2 size={17} />
              <span>{content.curriculum}</span>
            </div>
            <div className={styles.trustItem}>
              <CheckCircle2 size={17} />
              <span>{content.teachers}</span>
            </div>
          </div>
        </div>

        <div className={styles.visual}>
          <div className={styles.visualFrame}>
            <Image
              src={content.imageSrc}
              alt={content.imageAlt}
              width={820}
              height={620}
              sizes="(max-width: 960px) calc(100vw - 32px), 46vw"
              priority
              fetchPriority="high"
              className={styles.heroImage}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
