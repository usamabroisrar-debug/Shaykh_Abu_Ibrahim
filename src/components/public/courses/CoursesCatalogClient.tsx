"use client";

import { useMemo, useState } from "react";
import { CourseCard } from "@/components/home/courses/CourseCard";
import type { Course } from "@/data/courses";
import type { SiteLocale } from "@/lib/locale";
import styles from "./CoursesPage.module.css";

type CoursesCatalogClientProps = {
  courses: Course[];
  locale: SiteLocale;
};

const categoryLabels: Record<string, Partial<Record<SiteLocale, string>>> = {
  Qaida: { ur: "قاعدہ", ar: "القاعدة" },
  Nazra: { ur: "ناظرہ", ar: "القراءة" },
  Hifz: { ur: "حفظ", ar: "الحفظ" },
  Tajweed: { ur: "تجوید", ar: "التجويد" },
  Tarjuma: { ur: "ترجمہ", ar: "الترجمة" },
  Tafseer: { ur: "تفسیر", ar: "التفسير" },
  Hadith: { ur: "حدیث", ar: "الحديث" },
  Fiqh: { ur: "فقہ", ar: "الفقه" },
  Arabic: { ur: "عربی", ar: "العربية" },
  Kids: { ur: "بچوں کے لیے", ar: "للأطفال" },
};

const levelLabels: Record<string, Partial<Record<SiteLocale, string>>> = {
  Beginner: { ur: "ابتدائی", ar: "مبتدئ" },
  Intermediate: { ur: "درمیانی", ar: "متوسط" },
  Advanced: { ur: "اعلیٰ", ar: "متقدم" },
  "All Levels": { ur: "تمام سطحیں", ar: "كل المستويات" },
};

const copyByLocale: Record<
  SiteLocale,
  {
    allCategories: string;
    allLevels: string;
    showing: string;
    courseSingular: string;
    coursePlural: string;
    emptyTitle: string;
    emptyBody: string;
    resetBtn: string;
    categoryFilterLabel: string;
    levelFilterLabel: string;
  }
> = {
  en: {
    allCategories: "All Courses",
    allLevels: "All Levels",
    showing: "Showing",
    courseSingular: "course",
    coursePlural: "courses",
    emptyTitle: "No matching courses found",
    emptyBody: "Try selecting another category or learning level to explore available programs.",
    resetBtn: "Show all courses",
    categoryFilterLabel: "Filter courses by category",
    levelFilterLabel: "Filter courses by level",
  },
  ur: {
    allCategories: "تمام کورسز",
    allLevels: "تمام سطحیں",
    showing: "کل دکھائے جا رہے ہیں:",
    courseSingular: "کورس",
    coursePlural: "کورسز",
    emptyTitle: "کوئی مماثل کورس نہیں ملا",
    emptyBody: "دستیاب پروگرام دیکھنے کے لیے کوئی اور زمرہ یا سطح منتخب کریں۔",
    resetBtn: "تمام کورسز دکھائیں",
    categoryFilterLabel: "زمرے کے لحاظ سے کورسز فلٹر کریں",
    levelFilterLabel: "سطح کے لحاظ سے کورسز فلٹر کریں",
  },
  ar: {
    allCategories: "جميع الدورات",
    allLevels: "كل المستويات",
    showing: "عرض",
    courseSingular: "دورة",
    coursePlural: "دورات",
    emptyTitle: "لم يتم العثور على دورات مطابقة",
    emptyBody: "جرّب اختيار تصنيف أو مستوى تعليمي آخر لاستعراض البرامج المتاحة.",
    resetBtn: "عرض جميع الدورات",
    categoryFilterLabel: "تصفية الدورات حسب التصنيف",
    levelFilterLabel: "تصفية الدورات حسب المستوى",
  },
};

export function CoursesCatalogClient({ courses, locale }: CoursesCatalogClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedLevel, setSelectedLevel] = useState<string>("ALL");
  const copy = copyByLocale[locale];

  const categories = useMemo(() => {
    const preferred = [
      "Qaida",
      "Nazra",
      "Tajweed",
      "Hifz",
      "Tarjuma",
      "Tafseer",
      "Hadith",
      "Fiqh",
      "Arabic",
      "Kids",
    ];
    const present = Array.from(new Set(courses.map((c) => c.category)));
    return [
      ...preferred.filter((cat) => present.includes(cat as Course["category"])),
      ...present.filter((cat) => !preferred.includes(cat)),
    ];
  }, [courses]);

  const levels = useMemo(() => {
    const order = ["Beginner", "Intermediate", "Advanced", "All Levels"];
    const present = Array.from(new Set(courses.map((c) => c.level).filter(Boolean)));
    return order.filter((lvl) => present.includes(lvl as Course["level"]));
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      if (selectedCategory !== "ALL" && course.category !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== "ALL" && course.level !== selectedLevel) {
        return false;
      }
      return true;
    });
  }, [courses, selectedCategory, selectedLevel]);

  const countWord =
    filteredCourses.length === 1 ? copy.courseSingular : copy.coursePlural;

  return (
    <>
      <div className={styles.filterToolbar}>
        <div
          className={styles.filterPills}
          role="group"
          aria-label={copy.categoryFilterLabel}
        >
          <button
            type="button"
            className={`${styles.filterPill} ${selectedCategory === "ALL" ? styles.filterPillActive : ""}`}
            aria-pressed={selectedCategory === "ALL"}
            onClick={() => setSelectedCategory("ALL")}
          >
            {copy.allCategories}
          </button>
          {categories.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                className={`${styles.filterPill} ${isActive ? styles.filterPillActive : ""}`}
                aria-pressed={isActive}
                onClick={() => setSelectedCategory(cat)}
              >
                {categoryLabels[cat]?.[locale] || cat}
              </button>
            );
          })}
        </div>

        <div className={styles.toolbarRight}>
          {levels.length > 1 ? (
            <select
              className={styles.levelSelect}
              aria-label={copy.levelFilterLabel}
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
            >
              <option value="ALL">{copy.allLevels}</option>
              {levels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {levelLabels[lvl]?.[locale] || lvl}
                </option>
              ))}
            </select>
          ) : null}
          <span className={styles.countText} aria-live="polite">
            {copy.showing} <strong>{filteredCourses.length}</strong> {countWord}
          </span>
        </div>
      </div>

      {filteredCourses.length > 0 ? (
        <div className={styles.grid}>
          {filteredCourses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              locale={locale}
              variant="full"
            />
          ))}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <h3>{copy.emptyTitle}</h3>
          <p>{copy.emptyBody}</p>
          <button
            type="button"
            className={styles.resetBtn}
            onClick={() => {
              setSelectedCategory("ALL");
              setSelectedLevel("ALL");
            }}
          >
            {copy.resetBtn}
          </button>
        </div>
      )}
    </>
  );
}
