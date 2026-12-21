"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { Container } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import type { DailyGuidanceSlide, DailySlideCategory } from "@/services/slider/daily-slider.service";
import styles from "./DailySlider.module.css";

type DailySliderProps = {
  slides: DailyGuidanceSlide[];
  locale: SiteLocale;
};

const categoryLabels: Record<DailySlideCategory, Record<SiteLocale, string>> = {
  hadith: { en: "Hadith of the Day", ur: "آج کی حدیث", ar: "حديث اليوم" },
  fiqh: { en: "Islamic Fiqh", ur: "فقہِ اسلامی", ar: "الفقه الإسلامي" },
  arabic: { en: "Arabic Literature", ur: "ادبِ عربی", ar: "الأدب العربي" },
  reminder: { en: "Daily Reminder", ur: "روزانہ نصیحت", ar: "تذكير يومي" },
};

const uiCopy: Record<
  SiteLocale,
  { readMore: string; share: string; copied: string; prev: string; next: string; label: string }
> = {
  en: {
    readMore: "Explore Topic",
    share: "Share",
    copied: "Link copied",
    prev: "Previous slide",
    next: "Next slide",
    label: "Daily Islamic guidance",
  },
  ur: {
    readMore: "مزید پڑھیں",
    share: "شیئر کریں",
    copied: "لنک کاپی ہو گیا",
    prev: "پچھلی سلائیڈ",
    next: "اگلی سلائیڈ",
    label: "روزانہ اسلامی رہنمائی",
  },
  ar: {
    readMore: "اقرأ المزيد",
    share: "مشاركة",
    copied: "تم نسخ الرابط",
    prev: "الشريحة السابقة",
    next: "الشريحة التالية",
    label: "الإرشاد الإسلامي اليومي",
  },
};

export function DailySlider({ slides, locale }: DailySliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);
  const copy = uiCopy[locale];

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const current = slides[safeIndex];

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const timer = window.setInterval(goNext, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length, isPaused, goNext]);

  if (!current) {
    return null;
  }

  const title = current.title[locale] || current.title.en || current.title.ur || current.title.ar;
  const description =
    current.description[locale] ||
    current.description.en ||
    current.description.ur ||
    current.description.ar;

  async function handleShare(slide: DailyGuidanceSlide, slideTitle: string) {
    const shareUrl = `${window.location.origin}${slide.readMoreUrl.startsWith("/") ? slide.readMoreUrl : ""}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: slideTitle, text: slideTitle, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${slideTitle} — ${shareUrl}`);
      setCopiedId(slide.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(`${slideTitle} ${shareUrl}`)}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta > 0) goNext();
      else goPrev();
    }
  }

  return (
    <section className={styles.wrapper} aria-label={copy.label}>
      <Container>
        <div
          className={styles.carousel}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          role="region"
          aria-roledescription="carousel"
          aria-label={copy.label}
        >
          <article className={styles.slide}>
            <div className={styles.content}>
              <span className={styles.badge}>{categoryLabels[current.category][locale]}</span>
              <h2 className={styles.heading}>{title}</h2>
              <p className={styles.description}>{description}</p>
              <div className={styles.actions}>
                <Link
                  href={current.readMoreUrl || "/courses"}
                  className={styles.readMoreBtn}
                  aria-label={`${copy.readMore}: ${title}`}
                >
                  <span>{copy.readMore}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className={styles.shareBtn}
                  onClick={() => handleShare(current, title)}
                >
                  <Share2 size={16} aria-hidden="true" />
                  <span>{copiedId === current.id ? copy.copied : copy.share}</span>
                </button>
              </div>
            </div>

            <div className={styles.media}>
              <Image
                src={current.imageUrl || "/images/hero.webp"}
                alt={title}
                width={720}
                height={480}
                sizes="(max-width: 900px) calc(100vw - 32px), 42vw"
                priority={safeIndex === 0}
                className={styles.image}
              />
            </div>
          </article>

          {slides.length > 1 ? (
            <div className={styles.controls}>
              <div className={styles.dots} role="tablist" aria-label="Slide selector">
                {slides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={index === safeIndex}
                    aria-label={`Slide ${index + 1}`}
                    className={`${styles.dot} ${index === safeIndex ? styles.dotActive : ""}`}
                    onClick={() => setActiveIndex(index)}
                  />
                ))}
              </div>

              <div className={styles.arrows}>
                <button
                  type="button"
                  className={styles.arrowBtn}
                  onClick={goPrev}
                  aria-label={copy.prev}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className={styles.arrowBtn}
                  onClick={goNext}
                  aria-label={copy.next}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
