import type { LocalizedTextValue } from "@/lib/content-localization";

export type CourseCategory =
  | "Qaida"
  | "Nazra"
  | "Hifz"
  | "Tajweed"
  | "Tarjuma"
  | "Tafseer"
  | "Hadith"
  | "Fiqh"
  | "Arabic"
  | "Kids";

export type CourseLevel = "Beginner" | "Intermediate" | "Advanced" | "All Levels";

export type CourseStatus = "Draft" | "Published" | "Archived";

export type CourseTeacher = {
  name: string;
  slug: string;
  image: string;
  designation: string;
};

export type CourseSeo = {
  title: string;
  description: string;
  keywords: string[];
};

export type CourseCurriculumModule = {
  id: string;
  title: string;
  description?: string;
  topics: string[];
};

export type CourseStructuredInfo = {
  ageGroup?: string;
  audience?: string;
  courseDuration?: string;
  classDuration?: string;
  daysPerWeek?: string;
  learningMode?: string;
  prerequisites?: string;
  enrollmentInfo?: string;
  instructorName?: string;
};

export const COURSE_CATEGORY_OPTIONS: CourseCategory[] = [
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

export const COURSE_MAX_MODULES = 24;
export const COURSE_MAX_TOPICS_PER_MODULE = 30;
export const COURSE_MAX_OUTCOMES = 20;

export function normalizeCourseWhitespace(value?: string | null): string {
  return (value || "").replace(/\s+/g, " ").trim();
}

function hasControlChars(value: string): boolean {
  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);
}

export function validateCurriculumModulesInput(raw: unknown):
  | { ok: true; modules: CourseCurriculumModule[] }
  | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, modules: [] };
  }

  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, message: "Invalid curriculum module format." };
    }
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, message: "Curriculum modules must be a list." };
  }

  if (parsed.length > COURSE_MAX_MODULES) {
    return {
      ok: false,
      message: `A course can have at most ${COURSE_MAX_MODULES} curriculum modules.`,
    };
  }

  const modules: CourseCurriculumModule[] = [];
  for (let i = 0; i < parsed.length; i += 1) {
    const item = parsed[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, message: `Module ${i + 1} is invalid.` };
    }
    const record = item as Record<string, unknown>;
    const title = normalizeCourseWhitespace(typeof record.title === "string" ? record.title : "");
    const description = normalizeCourseWhitespace(
      typeof record.description === "string" ? record.description : ""
    );

    if (!title || title.length < 2) {
      return {
        ok: false,
        message: `Module ${i + 1} requires a title (at least 2 characters).`,
      };
    }
    if (title.length > 120 || hasControlChars(title)) {
      return {
        ok: false,
        message: `Module ${i + 1} title is invalid or exceeds 120 characters.`,
      };
    }
    if (description.length > 400 || hasControlChars(description)) {
      return {
        ok: false,
        message: `Module ${i + 1} description is invalid or exceeds 400 characters.`,
      };
    }

    const rawTopics = Array.isArray(record.topics) ? record.topics : [];
    const topics = rawTopics
      .map((topic) => normalizeCourseWhitespace(typeof topic === "string" ? topic : ""))
      .filter(Boolean);

    if (topics.length === 0) {
      return {
        ok: false,
        message: `Module "${title}" must include at least one topic.`,
      };
    }
    if (topics.length > COURSE_MAX_TOPICS_PER_MODULE) {
      return {
        ok: false,
        message: `Module "${title}" can have at most ${COURSE_MAX_TOPICS_PER_MODULE} topics.`,
      };
    }
    for (const topic of topics) {
      if (topic.length < 2 || topic.length > 200 || hasControlChars(topic)) {
        return {
          ok: false,
          message: `Topics in "${title}" must be 2–200 characters.`,
        };
      }
    }

    const id =
      typeof record.id === "string" && record.id.trim()
        ? record.id.trim().slice(0, 64)
        : `mod-${i + 1}`;

    modules.push({
      id,
      title,
      ...(description ? { description } : {}),
      topics,
    });
  }

  return { ok: true, modules };
}

export function validateCourseStringListInput(
  raw: unknown,
  label = "Items",
  maxItems = COURSE_MAX_OUTCOMES,
  maxLen = 220
): { ok: true; items: string[] } | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, items: [] };
  }

  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, message: `${label} format is invalid.` };
    }
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, message: `${label} must be a list.` };
  }

  const items = parsed
    .map((entry) => normalizeCourseWhitespace(typeof entry === "string" ? entry : ""))
    .filter(Boolean);

  if (items.length > maxItems) {
    return { ok: false, message: `${label} can have at most ${maxItems} entries.` };
  }

  for (const item of items) {
    if (item.length < 2 || item.length > maxLen || hasControlChars(item)) {
      return {
        ok: false,
        message: `Each entry in ${label.toLowerCase()} must be 2–${maxLen} characters.`,
      };
    }
  }

  return { ok: true, items };
}

export function validateCourseStructuredInfo(raw: unknown):
  | { ok: true; info: CourseStructuredInfo }
  | { ok: false; message: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: true, info: {} };
  }

  const record = raw as Record<string, unknown>;
  const keys: Array<[keyof CourseStructuredInfo, string, number]> = [
    ["ageGroup", "Age group", 80],
    ["audience", "Audience", 100],
    ["courseDuration", "Course duration", 80],
    ["classDuration", "Class duration", 80],
    ["daysPerWeek", "Days per week", 80],
    ["learningMode", "Learning mode", 100],
    ["prerequisites", "Prerequisites", 240],
    ["enrollmentInfo", "Enrollment info", 140],
    ["instructorName", "Instructor name", 120],
  ];

  const info: CourseStructuredInfo = {};
  for (const [key, label, maxLen] of keys) {
    const val = normalizeCourseWhitespace(typeof record[key] === "string" ? (record[key] as string) : "");
    if (!val) continue;
    if (val.length > maxLen || hasControlChars(val)) {
      return {
        ok: false,
        message: `${label} must be ${maxLen} characters or fewer.`,
      };
    }
    info[key] = val;
  }

  return { ok: true, info };
}

export type Course = {
  id: string;
  title: LocalizedTextValue;
  slug: string;

  shortDescription: LocalizedTextValue;
  description: LocalizedTextValue;
  rawDescription?: LocalizedTextValue;
  rawContent?: LocalizedTextValue;
  whatsappMessage?: LocalizedTextValue;

  image: string;
  banner: string;
  thumbnail: string;

  category: CourseCategory;
  level: CourseLevel;
  status: CourseStatus;

  duration: string;
  language: string;

  students: number;
  lessons: number;
  rating: number;
  reviews: number;

  price: number;
  discountPrice?: number;

  certificate: boolean;
  featured: boolean;
  isPopular: boolean;
  isTrending: boolean;

  order: number;

  tags: string[];

  teacher: CourseTeacher;

  curriculum: string[];
  curriculumModules?: CourseCurriculumModule[];
  structuredInfo?: CourseStructuredInfo;
  requirements: string[];
  outcomes: string[];

  seo: CourseSeo;

  createdAt: string;
  updatedAt: string;
};
