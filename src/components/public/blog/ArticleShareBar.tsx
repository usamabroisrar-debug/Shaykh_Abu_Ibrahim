"use client";

import { useState } from "react";
import type { SiteLocale } from "@/lib/locale";
import styles from "./ArticleShareBar.module.css";

type ArticleShareBarProps = {
  title: string;
  url: string;
  locale?: SiteLocale;
};

export function ArticleShareBar({
  title,
  url,
  locale = "en",
}: ArticleShareBarProps) {
  const [copied, setCopied] = useState(false);

  const isUrdu = locale === "ur";
  const isArabic = locale === "ar";
  const shareLabel = isUrdu
    ? "مضمون شیئر کریں"
    : isArabic
      ? "مشاركة المقال"
      : "Share this article";
  const whatsappLabel = isUrdu
    ? "واٹس ایپ پر شیئر کریں"
    : isArabic
      ? "مشاركة عبر واتساب"
      : "Share on WhatsApp";
  const copyLabel = copied
    ? isUrdu
      ? "لنک کاپی ہو گیا"
      : isArabic
        ? "تم نسخ الرابط"
        : "Link copied!"
    : isUrdu
      ? "مضمون کا لنک کاپی کریں"
      : isArabic
        ? "نسخ رابط المقال"
        : "Copy Article Link";

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`;

  async function handleCopy() {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else if (typeof document !== "undefined") {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "absolute";
        input.style.left = "-9999px";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className={styles.shareBar}
      dir={isUrdu || isArabic ? "rtl" : "ltr"}
    >
      <span className={styles.label}>{shareLabel}</span>
      <div className={styles.actions}>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.whatsappButton}
        >
          {whatsappLabel}
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className={styles.copyButton}
          aria-live="polite"
        >
          {copyLabel}
        </button>
      </div>
    </div>
  );
}
