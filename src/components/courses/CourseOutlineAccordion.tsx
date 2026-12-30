"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown } from "lucide-react";
import type { CourseCurriculumModule } from "@/data/courses";
import type { SiteLocale } from "@/lib/locale";
import styles from "./CourseOutlineAccordion.module.css";

type CourseOutlineAccordionProps = {
  modules?: CourseCurriculumModule[];
  fallbackItems: string[];
  detailsHref: string;
  locale: SiteLocale;
  compact?: boolean;
};

const copyByLocale: Record<
  SiteLocale,
  {
    trigger: string;
    moduleLabel: string;
    viewFull: string;
    defaultModule: string;
  }
> = {
  en: {
    trigger: "Course Outline",
    moduleLabel: "Module",
    viewFull: "View Full Curriculum",
    defaultModule: "Key Topics Covered",
  },
  ur: {
    trigger: "کورس کا نصاب",
    moduleLabel: "ماڈیول",
    viewFull: "مکمل نصاب دیکھیں",
    defaultModule: "اہم موضوعات",
  },
  ar: {
    trigger: "مخطط الدورة",
    moduleLabel: "الوحدة",
    viewFull: "عرض المنهج الكامل",
    defaultModule: "الموضوعات الأساسية",
  },
};

export function CourseOutlineAccordion({
  modules,
  fallbackItems,
  detailsHref,
  locale,
  compact = false,
}: CourseOutlineAccordionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const copy = copyByLocale[locale];

  const normalizedModules: CourseCurriculumModule[] =
    modules && modules.length > 0
      ? modules
      : [
          {
            id: "fallback",
            title: copy.defaultModule,
            topics: fallbackItems.slice(0, 6),
          },
        ];

  const visibleModules = compact ? normalizedModules.slice(0, 2) : normalizedModules;
  const hasMoreModules = compact && normalizedModules.length > 2;

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.trigger}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className={styles.triggerLeft}>
          <BookOpen size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>{copy.trigger}</span>
          <span className={styles.countBadge}>{normalizedModules.length}</span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`}
          aria-hidden="true"
        />
      </button>

      <div
        id={panelId}
        className={`${styles.panel} ${isOpen ? styles.panelOpen : ""}`}
        hidden={!isOpen}
      >
        <div className={styles.panelInner}>
          {visibleModules.map((mod, idx) => (
            <div key={mod.id || idx} className={styles.moduleBlock}>
              <div className={styles.moduleTitle}>
                {modules && modules.length > 0 ? (
                  <span className={styles.moduleIndex}>
                    {copy.moduleLabel} {idx + 1}:
                  </span>
                ) : null}{" "}
                <span>{mod.title}</span>
              </div>
              {mod.description && !compact ? (
                <p className={styles.moduleDesc}>{mod.description}</p>
              ) : null}
              <ul className={styles.topicList}>
                {(compact ? mod.topics.slice(0, 3) : mod.topics).map((topic, tIdx) => (
                  <li key={`${mod.id}-${tIdx}`}>{topic}</li>
                ))}
              </ul>
            </div>
          ))}

          {hasMoreModules || compact ? (
            <Link href={`${detailsHref}#curriculum`} className={styles.fullLink}>
              {copy.viewFull}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
