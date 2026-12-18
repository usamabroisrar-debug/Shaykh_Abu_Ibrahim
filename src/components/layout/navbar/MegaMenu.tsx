import Link from "next/link";
import { courseNavigation } from "@/data/navigation";
import { type SiteLocale } from "@/lib/locale";
import styles from "./MegaMenu.module.css";

const courseLabels = {
  en: {
    "Stories of the Prophets & History": "Stories of the Prophets & History",
    "Quran Nazirah & Tajweed": "Quran Nazirah & Tajweed",
    "Quran Translation & Hadith": "Quran Translation & Hadith",
    "Arabic Language & Literature": "Arabic Language & Literature",
    "One-on-One Online Tuition": "One-on-One Online Tuition",
  },
  ur: {
    "Stories of the Prophets & History": "قصص الانبیاء اور اسلامی تاریخ",
    "Quran Nazirah & Tajweed": "قرآن ناظرہ اور تجوید",
    "Quran Translation & Hadith": "ترجمہ قرآن اور حدیث",
    "Arabic Language & Literature": "عربی زبان اور ادب",
    "One-on-One Online Tuition": "ون آن ون آن لائن ٹیوشن",
  },
  ar: {
    "Stories of the Prophets & History": "قصص الأنبياء والتاريخ",
    "Quran Nazirah & Tajweed": "تلاوة القرآن والتجويد",
    "Quran Translation & Hadith": "ترجمة القرآن والحديث",
    "Arabic Language & Literature": "اللغة العربية وآدابها",
    "One-on-One Online Tuition": "دروس خصوصية فردية",
  },
} as const;

export function MegaMenu({ locale }: { locale: SiteLocale }) {
  const labels = courseLabels[locale];

  return (
    <div className={styles.menu}>
      {courseNavigation.map((course, index) => (
        <Link key={`${course.title}-${index}`} href={course.href} className={styles.item}>
          {labels[course.title as keyof typeof labels] || course.title}
        </Link>
      ))}
    </div>
  );
}
