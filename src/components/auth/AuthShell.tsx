import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { SiteLocale } from "@/lib/locale";
import styles from "./AuthForms.module.css";

type AuthShellProps = {
  locale?: SiteLocale;
  mode?: "centered" | "split";
  eyebrow?: string;
  title?: string;
  description?: string;
  benefits?: Array<{ title: string; text: string }>;
  children: React.ReactNode;
};

const topBarCopy = {
  en: {
    brand: "Shaykh Abu Ibrahim",
    back: "Back to Academy",
  },
  ur: {
    brand: "شیخ ابو ابراہیم",
    back: "اکیڈمی پر واپس",
  },
  ar: {
    brand: "شيخ أبو إبراهيم",
    back: "العودة إلى الأكاديمية",
  },
} as const;

export function AuthShell({
  locale = "en",
  mode = "split",
  eyebrow,
  title,
  description,
  benefits = [],
  children,
}: AuthShellProps) {
  const navCopy = topBarCopy[locale];

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <Link href="/" className={styles.brandLink}>
          <Image
            src="/images/logo-transparent.webp"
            alt={navCopy.brand}
            width={36}
            height={36}
          />
          <span>{navCopy.brand}</span>
        </Link>

        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{navCopy.back}</span>
        </Link>
      </header>

      <main className={styles.main}>
        {mode === "centered" ? (
          <section className={styles.centeredCard}>{children}</section>
        ) : (
          <div className={styles.shell}>
            <section className={styles.panel}>
              {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
              {title ? <h1>{title}</h1> : null}
              {description ? <p>{description}</p> : null}

              {benefits.length > 0 ? (
                <div className={styles.panelList}>
                  {benefits.map((item) => (
                    <div key={item.title} className={styles.panelItem}>
                      <strong>{item.title}</strong>
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            <section className={styles.card}>{children}</section>
          </div>
        )}
      </main>
    </div>
  );
}
