import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isDatabaseConfigured, shouldUseDatabaseReads } from "@/lib/server";
import {
  COURSE_CATEGORY_OPTIONS,
  validateCourseStringListInput,
  validateCourseStructuredInfo,
  validateCurriculumModulesInput,
  type Course,
  type CourseCategory,
  type CourseCurriculumModule,
  type CourseLevel,
  type CourseStructuredInfo,
} from "@/data/courses";
import { normalizeSlug } from "@/utils/slug";

const categoryImageMap: Record<CourseCategory, string> = {
  Qaida: "/images/courses/qaida.webp",
  Nazra: "/images/courses/nazra.webp",
  Hifz: "/images/courses/hifz.webp",
  Tajweed: "/images/courses/tajweed-master.webp",
  Tarjuma: "/images/courses/quran-translation.webp",
  Tafseer: "/images/courses/tafseer-course.webp",
  Hadith: "/images/courses/hadith-studies.webp",
  Fiqh: "/images/courses/fiqh.webp",
  Arabic: "/images/courses/qaida.webp",
  Kids: "/images/courses/qaida.webp",
};

function normalizeInstructorName(name?: string | null) {
  const value = name?.trim();

  if (!value) {
    return "Academy Faculty";
  }

  if (/shayk?h?\s+abdul\s+hadi/i.test(value)) {
    return "Shaykh Abu Ibrahim";
  }

  return value;
}

function inferCourseCategory(title: string): CourseCategory {
  const value = title.toLowerCase();

  if (value.includes("dars") || value.includes("nizami")) return "Fiqh";
  if (value.includes("nazra")) return "Nazra";
  if (value.includes("hifz")) return "Hifz";
  if (value.includes("tajweed")) return "Tajweed";
  if (value.includes("tarjuma") || value.includes("translation")) return "Tarjuma";
  if (value.includes("tafseer")) return "Tafseer";
  if (value.includes("hadith")) return "Hadith";
  if (value.includes("fiqh")) return "Fiqh";
  if (value.includes("arabic")) return "Arabic";
  if (value.includes("kids")) return "Kids";

  return "Qaida";
}

function normalizeCourseLevel(level?: string | null): CourseLevel {
  if (level === "Beginner" || level === "Intermediate" || level === "Advanced") {
    return level;
  }

  return "All Levels";
}

function buildListFromContent(content: string | null | undefined, fallback: string[]) {
  const lines = (content || "")
    .split(/\r?\n/)
    .map((item) => item.replace(/^[-*]\s*/, "").trim())
    .filter((item) => item && !/^(english|urdu|arabic)\b/i.test(item));

  return lines.length ? lines.slice(0, 8) : fallback;
}

function sortPublicCourses(courses: Course[]) {
  return [...courses].sort(
    (left, right) =>
      Number(right.featured) - Number(left.featured) ||
      (left.order || 999) - (right.order || 999) ||
      String(left.title || "").localeCompare(String(right.title || ""))
  );
}

type CourseLocaleContent = {
  title?: Partial<Record<"en" | "ur" | "ar", string>>;
  description?: Partial<Record<"en" | "ur" | "ar", string>>;
  content?: Partial<Record<"en" | "ur" | "ar", string>>;
  image?: string;
  order?: number;
  category?: string;
  whatsappMessage?: Partial<Record<"en" | "ur" | "ar", string>>;
  curriculumModules?: CourseCurriculumModule[];
  outcomes?: string[];
  structuredInfo?: CourseStructuredInfo;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeLocaleContent(value: unknown): CourseLocaleContent {
  return isRecord(value) ? (value as CourseLocaleContent) : {};
}

function resolveLocaleBucket(
  value: Partial<Record<"en" | "ur" | "ar", string>> | undefined,
  fallback: string | null | undefined
) {
  const bucket = {
    en: value?.en?.trim() || fallback?.trim() || "",
    ur: value?.ur?.trim() || "",
    ar: value?.ar?.trim() || "",
  };

  return bucket.en || bucket.ur || bucket.ar ? bucket : fallback?.trim() || "";
}

function toPublicCourseFromDb(course: {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  content: string | null;
  localeContent: unknown;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  level: string | null;
  duration: string | null;
  price: { toNumber(): number } | number | string | null;
  featured: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  teacher: { name: string | null; image: string | null } | null;
  lessons: { id: string }[];
  enrollments: { id: string }[];
}): Course {
  const localeContent = normalizeLocaleContent(course.localeContent);
  const localizedTitle = resolveLocaleBucket(localeContent.title, course.title);
  const localizedDescription = resolveLocaleBucket(localeContent.description, course.description);
  const localizedContent = resolveLocaleBucket(localeContent.content, course.content);
  const localizedWhatsappMessage = resolveLocaleBucket(
    localeContent.whatsappMessage,
    undefined
  );
  const explicitCategory =
    typeof localeContent.category === "string"
      ? COURSE_CATEGORY_OPTIONS.find(
          (item) => item.toLowerCase() === localeContent.category?.trim().toLowerCase()
        )
      : undefined;
  const category = explicitCategory || inferCourseCategory(course.title);
  const customImage =
    typeof localeContent.image === "string" && localeContent.image.trim()
      ? localeContent.image.trim()
      : "";
  const image = customImage || categoryImageMap[category];
  const displayOrder =
    typeof localeContent.order === "number" &&
    Number.isFinite(localeContent.order)
      ? localeContent.order
      : 999;
  const description =
    (typeof localizedDescription === "string" ? localizedDescription : localizedDescription.en) ||
    `${course.title} built for students who want structured Islamic learning with clear progress.`;

  const modulesValidation = validateCurriculumModulesInput(localeContent.curriculumModules);
  const curriculumModules = modulesValidation.ok && modulesValidation.modules.length
    ? modulesValidation.modules
    : undefined;

  const outcomesValidation = validateCourseStringListInput(localeContent.outcomes, "Outcomes");
  const customOutcomes = outcomesValidation.ok && outcomesValidation.items.length
    ? outcomesValidation.items
    : null;

  const infoValidation = validateCourseStructuredInfo(localeContent.structuredInfo);
  const structuredInfo = infoValidation.ok && Object.keys(infoValidation.info).length
    ? infoValidation.info
    : undefined;

  const fallbackCurriculumLines = buildListFromContent(
    typeof localizedContent === "string"
      ? localizedContent
      : localizedContent.en || localizedContent.ur || localizedContent.ar,
    [
      "Guided weekly lessons",
      "Teacher-led explanation",
      "Practical assignments",
      "Structured revision",
    ]
  );

  const curriculumLines = curriculumModules
    ? curriculumModules.flatMap((mod) => [mod.title, ...mod.topics]).slice(0, 16)
    : fallbackCurriculumLines;

  const teacherName = structuredInfo?.instructorName
    ? structuredInfo.instructorName
    : normalizeInstructorName(course.teacher?.name);

  const requirements = structuredInfo?.prerequisites
    ? [structuredInfo.prerequisites]
    : [
        "Stable internet connection",
        "Regular attendance",
        "Notebook for study",
      ];

  const resolvedPrice =
    typeof course.price === "number"
      ? course.price
      : typeof course.price === "string"
        ? Number(course.price) || 0
        : course.price && typeof course.price.toNumber === "function"
          ? course.price.toNumber()
          : 0;

  return {
    id: course.id,
    title: localizedTitle || course.title,
    slug: course.slug,
    shortDescription: description,
    description,
    rawDescription: localizedDescription || undefined,
    whatsappMessage: localizedWhatsappMessage || undefined,
    image,
    banner: image,
    thumbnail: image,
    category,
    level: normalizeCourseLevel(course.level),
    status:
      course.status === "PUBLISHED"
        ? "Published"
        : course.status === "ARCHIVED"
          ? "Archived"
          : "Draft",
    duration: structuredInfo?.courseDuration || course.duration?.trim() || "Flexible schedule",
    language: "English, Urdu, Arabic",
    students: course.enrollments.length,
    lessons: Math.max(course.lessons.length, curriculumModules ? curriculumModules.length : 1),
    rating: 5,
    reviews: 0,
    price: resolvedPrice,
    discountPrice: undefined,
    certificate: true,
    featured: course.featured,
    isPopular: course.featured,
    isTrending: false,
    order: displayOrder,
    tags: [category, "Islamic Learning", "Online Course"],
    teacher: {
      name: teacherName,
      slug: "teachers",
      image: course.teacher?.image || "/images/logo-transparent.webp",
      designation: "Islamic Instructor",
    },
    curriculum: curriculumLines,
    curriculumModules,
    structuredInfo,
    rawContent: localizedContent || undefined,
    requirements,
    outcomes: customOutcomes || [
      `Build stronger understanding in ${course.title}`,
      "Study with clearer structure and consistency",
      "Follow guided progress with teacher support",
    ],
    seo: {
      title: `${course.title} | Shaykh Abu Ibrahim`,
      description,
      keywords: [course.title, category, "Online Islamic Course"],
    },
    createdAt: new Date(course.createdAt).toISOString().slice(0, 10),
    updatedAt: new Date(course.updatedAt).toISOString().slice(0, 10),
  };
}

const getCachedPublishedCourses = unstable_cache(
  async () => {
    try {
      const rows = await prisma.course.findMany({
        where: {
          status: "PUBLISHED",
        },
        include: {
          lessons: {
            select: {
              id: true,
            },
          },
          enrollments: {
            select: {
              id: true,
            },
          },
          teacher: {
            select: {
              name: true,
              image: true,
            },
          },
        },
        orderBy: {
          updatedAt: "desc",
        },
      });
      return rows.map((row) => ({
        ...row,
        price: row.price ? Number(row.price) : 0,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));
    } catch {
      return [];
    }
  },
  ["public-courses-list"],
  { revalidate: 300, tags: ["public-courses"] }
);

async function getDatabasePublishedCourses() {
  if (!isDatabaseConfigured()) {
    return [];
  }

  return getCachedPublishedCourses();
}

export async function getCourseBySlugFromDb(slug: string) {
  if (!isDatabaseConfigured()) {
    return null;
  }

  try {
    return await prisma.course.findUnique({
      where: { slug },
      include: {
        lessons: true,
        enrollments: true,
      },
    });
  } catch {
    return null;
  }
}

export async function ensureCourseRecordBySlug(slug: string) {
  if (!isDatabaseConfigured()) {
    return null;
  }

  return getCourseBySlugFromDb(slug);
}

export async function getTeacherCourses(teacherId: string) {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    return await prisma.course.findMany({
      where: { teacherId },
      include: {
        lessons: true,
        enrollments: true,
      },
      orderBy: { updatedAt: "desc" },
    });
  } catch {
    return [];
  }
}

export async function getRecentCourses(limit = 8) {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    return await prisma.course.findMany({
      include: {
        enrollments: true,
      },
      orderBy: { updatedAt: "desc" },
      take: limit,
    });
  } catch {
    return [];
  }
}

const blueprintCourses: Course[] = [
  {
    id: "bp-prophets-history",
    title: {
      en: "Stories of the Prophets, Companions, and Authentic Islamic History",
      ur: "قصص الانبیاء، سیرتِ صحابہ اور مستند اسلامی تاریخ",
      ar: "قصص الأنبياء وسير الصحابة والتاريخ الإسلامي الموثوق",
    },
    slug: "stories-of-the-prophets-and-islamic-history",
    shortDescription:
      "Special course for children covering the lives of the Prophets, Sahabah, authentic Islamic history, and moral values.",
    description:
      "An engaging educational course designed to develop Islamic knowledge, moral values, and character in children and the younger generation.",
    rawDescription: {
      en: "Special Course for Children: An engaging course covering the lives of the Prophets (peace be upon them), Sahabah (may Allah be pleased with them), authentic Islamic history, and moral values.",
      ur: "بچوں کے لیے خصوصی کورس: انبیائے کرام علیہم السلام، صحابہ کرامؓ کی حیاتِ طیبہ، مستند اسلامی تاریخ اور اخلاقی تربیت پر مشتمل دلچسپ کورس۔",
      ar: "دورة خاصة للأطفال تتناول قصص الأنبياء وسير الصحابة والتاريخ الإسلامي الموثوق والقيم الأخلاقية.",
    },
    image: "/images/courses/qaida.webp",
    banner: "/images/courses/qaida.webp",
    thumbnail: "/images/courses/qaida.webp",
    category: "Kids",
    level: "Beginner",
    status: "Published",
    duration: "Flexible schedule",
    language: "English, Urdu",
    students: 0,
    lessons: 12,
    rating: 5,
    reviews: 0,
    price: 0,
    certificate: true,
    featured: true,
    isPopular: true,
    isTrending: false,
    order: 1,
    teacher: {
      name: "Al-Shaikh Abu Ibrahim Israr Ahmed",
      slug: "shaykh-abu-ibrahim",
      designation: "Scholar & Academy Director",
      image: "/images/logo-transparent.webp",
    },
    outcomes: [
      "Lives and teachings of the Prophets (peace be upon them)",
      "Lives of the Sahabah (may Allah be pleased with them)",
      "Authentic Islamic history from reliable sources",
      "Important Islamic lessons and moral values",
    ],
    curriculum: [
      "Stories of the Prophets (AS) & Lessons in Tawheed",
      "Seerah & Noble Companions (RA)",
      "Authentic Islamic History & Character Building",
    ],
    requirements: ["Suitable for children and young learners", "Parental encouragement and regular attendance"],
    tags: ["Kids", "Islamic History", "Seerah", "Tarbiyah"],
    seo: {
      title: "Stories of the Prophets & Authentic Islamic History | Children's Course",
      description: "Special Islamic history course for children covering the Prophets, Sahabah, and moral values.",
      keywords: ["Stories of the Prophets", "Islamic History for Kids", "Sahabah"],
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bp-quran-nazirah-tajweed",
    title: {
      en: "Quran Nazirah & Tajweed",
      ur: "ناظرہ قرآن اور تجوید",
      ar: "تلاوة القرآن والتجويد",
    },
    slug: "quran-nazirah-and-tajweed",
    shortDescription:
      "A Quran learning course for children and adults focusing on correct recitation, Makharij, and Tajweed rules.",
    description:
      "A Quran learning course for children and adults, focusing on correct Quranic recitation, proper pronunciation and articulation points (Makharij), rules of Tajweed, and guided learning.",
    rawDescription: {
      en: "For children and adults: correct Quranic recitation, proper articulation points (Makharij), Tajweed rules, and individual guided attention.",
      ur: "بچوں اور بڑوں کے لیے درست تلاوت، مخارج کی ادائیگی، قواعدِ تجوید اور انفرادی توجہ کے ساتھ ناظرہ قرآن کورس۔",
      ar: "دورة للأطفال والكبار تركز على التلاوة الصحيحة ومخارج الحروف وأحكام التجويد مع متابعة فردية.",
    },
    image: "/images/courses/nazra.webp",
    banner: "/images/courses/nazra.webp",
    thumbnail: "/images/courses/nazra.webp",
    category: "Nazra",
    level: "All Levels",
    status: "Published",
    duration: "Flexible schedule",
    language: "English, Urdu, Arabic",
    students: 0,
    lessons: 16,
    rating: 5,
    reviews: 0,
    price: 0,
    certificate: true,
    featured: true,
    isPopular: true,
    isTrending: false,
    order: 2,
    teacher: {
      name: "Al-Shaikh Abu Ibrahim Israr Ahmed",
      slug: "shaykh-abu-ibrahim",
      designation: "Scholar & Academy Director",
      image: "/images/logo-transparent.webp",
    },
    outcomes: [
      "Correct Quranic recitation",
      "Proper pronunciation and articulation points (Makharij)",
      "Applied rules of Tajweed",
      "Individual attention and guided learning",
    ],
    curriculum: [
      "Makharij & Sifaat of Arabic Letters",
      "Rules of Noon Sakinah, Meem Sakinah & Madd",
      "Fluent Nazirah Recitation with Teacher Correction",
    ],
    requirements: ["Open to children and adults", "Quiet space for live recitation"],
    tags: ["Nazirah", "Tajweed", "Makharij", "Quran"],
    seo: {
      title: "Quran Nazirah & Tajweed Course",
      description: "Learn correct Quran recitation, Makharij, and Tajweed rules with individual guidance.",
      keywords: ["Quran Nazirah", "Tajweed", "Makharij"],
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bp-quran-translation-hadith",
    title: {
      en: "Quran Translation & Selected Hadith",
      ur: "ترجمہ قرآن اور منتخب احادیث",
      ar: "ترجمة القرآن والأحاديث المختارة",
    },
    slug: "quran-translation-and-selected-hadith",
    shortDescription:
      "Understandable contextual Quran translation and explanation of selected authentic Hadith for everyday life.",
    description:
      "An educational course covering understandable and contextual Quran translation, explanation of selected authentic Hadith, and practical Islamic teachings for everyday life.",
    rawDescription: {
      en: "Understandable contextual Quran translation, explanation of selected authentic Hadith, and practical Islamic teachings in easy-to-follow online classes.",
      ur: "آسان اور باحوالہ ترجمہ قرآن، منتخب مستند احادیث کی تشریح اور روزمرہ زندگی کے لیے عملی اسلامی تعلیمات۔",
      ar: "ترجمة مفهومة للقرآن وشرح أحاديث صحيحة مختارة وتطبيقات عملية للحياة اليومية.",
    },
    image: "/images/courses/quran-translation.webp",
    banner: "/images/courses/quran-translation.webp",
    thumbnail: "/images/courses/quran-translation.webp",
    category: "Tarjuma",
    level: "All Levels",
    status: "Published",
    duration: "Flexible schedule",
    language: "English, Urdu",
    students: 0,
    lessons: 16,
    rating: 5,
    reviews: 0,
    price: 0,
    certificate: true,
    featured: true,
    isPopular: false,
    isTrending: false,
    order: 3,
    teacher: {
      name: "Al-Shaikh Abu Ibrahim Israr Ahmed",
      slug: "shaykh-abu-ibrahim",
      designation: "Scholar & Academy Director",
      image: "/images/logo-transparent.webp",
    },
    outcomes: [
      "Understandable and contextual Quran translation",
      "Explanation of selected authentic Hadith",
      "Practical Islamic teachings for everyday life",
      "Easy-to-follow online classes",
    ],
    curriculum: [
      "Contextual Word-by-Word & Idiomatic Quran Translation",
      "Selected Authentic Hadith & Commentary",
      "Practical Application in Worship & Character",
    ],
    requirements: ["Basic Quran reading ability recommended"],
    tags: ["Translation", "Hadith", "Tafseer", "Tarbiyah"],
    seo: {
      title: "Quran Translation & Selected Hadith Course",
      description: "Contextual Quran translation and commentary on selected authentic Hadith for everyday life.",
      keywords: ["Quran Translation", "Selected Hadith", "Islamic Studies"],
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bp-arabic-language-literature",
    title: {
      en: "Arabic Language & Literature",
      ur: "عربی زبان و ادب",
      ar: "اللغة العربية وآدابها",
    },
    slug: "arabic-language-and-literature",
    shortDescription:
      "Comprehensive Arabic course covering conversation, reading, vocabulary, grammar, and classical Arabic literature.",
    description:
      "A comprehensive Arabic learning course covering conversational Arabic, reading and comprehension, vocabulary and grammar, and classical Arabic literature.",
    rawDescription: {
      en: "Conversational Arabic, reading comprehension, vocabulary and grammar, classical Arabic literature, and understanding Arabic texts and expressions.",
      ur: "عربی بول چال، قراءت و فہم، لغت و نحو و صرف، اور کلاسیکی عربی ادب کی تفہیم پر مشتمل جامع کورس۔",
      ar: "دورة شاملة في المحادثة والقراءة والمفردات والنحو والأدب العربي الكلاسيكي وفهم النصوص.",
    },
    image: "/images/courses/tafseer-course.webp",
    banner: "/images/courses/tafseer-course.webp",
    thumbnail: "/images/courses/tafseer-course.webp",
    category: "Arabic",
    level: "All Levels",
    status: "Published",
    duration: "Flexible schedule",
    language: "English, Urdu, Arabic",
    students: 0,
    lessons: 20,
    rating: 5,
    reviews: 0,
    price: 0,
    certificate: true,
    featured: true,
    isPopular: false,
    isTrending: false,
    order: 4,
    teacher: {
      name: "Al-Shaikh Abu Ibrahim Israr Ahmed",
      slug: "shaykh-abu-ibrahim",
      designation: "Scholar & Academy Director",
      image: "/images/logo-transparent.webp",
    },
    outcomes: [
      "Conversational Arabic fluency",
      "Arabic reading and comprehension",
      "Core vocabulary and grammar (Nahw & Sarf)",
      "Classical Arabic literature and text analysis",
    ],
    curriculum: [
      "Foundational Arabic Grammar & Vocabulary",
      "Conversational Practice & Reading Comprehension",
      "Classical Arabic Prose, Poetry & Literary Expressions",
    ],
    requirements: ["Ability to read Arabic script"],
    tags: ["Arabic", "Grammar", "Literature", "Conversation"],
    seo: {
      title: "Arabic Language & Literature Course",
      description: "Comprehensive Arabic conversation, grammar, comprehension, and classical literature.",
      keywords: ["Arabic Language", "Arabic Literature", "Arabic Grammar"],
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bp-one-on-one-tuition",
    title: {
      en: "Special One-on-One Online Tuition",
      ur: "خصوصی ون ٹو ون آن لائن ٹیوشن",
      ar: "دروس خصوصية فردية عبر الإنترنت",
    },
    slug: "special-one-on-one-online-tuition",
    shortDescription:
      "Personalized online teaching tailored to your educational requirements, current level, schedule, and goals.",
    description:
      "Personalized online teaching based on each student's educational requirements, current learning level, preferred schedule, and individual academic goals.",
    rawDescription: {
      en: "Personalized one-on-one classes tailored to each student's educational requirements, current learning level, preferred schedule, and academic goals.",
      ur: "طالب علم کی تعلیمی ضروریات، موجودہ سطح، پسندیدہ اوقات اور انفرادی اہداف کے مطابق خصوصی ون ٹو ون آن لائن تدریس۔",
      ar: "تدريس فردي مخصص حسب احتياجات الطالب ومستواه الحالي وجدوله المفضل وأهدافه التعليمية.",
    },
    image: "/images/courses/tajweed-master.webp",
    banner: "/images/courses/tajweed-master.webp",
    thumbnail: "/images/courses/tajweed-master.webp",
    category: "Fiqh",
    level: "All Levels",
    status: "Published",
    duration: "Custom schedule",
    language: "English, Urdu, Arabic",
    students: 0,
    lessons: 12,
    rating: 5,
    reviews: 0,
    price: 0,
    certificate: true,
    featured: true,
    isPopular: true,
    isTrending: false,
    order: 5,
    teacher: {
      name: "Al-Shaikh Abu Ibrahim Israr Ahmed",
      slug: "shaykh-abu-ibrahim",
      designation: "Scholar & Academy Director",
      image: "/images/logo-transparent.webp",
    },
    outcomes: [
      "Customized curriculum for your learning requirements",
      "Adapted to your current level and pace",
      "Flexible worldwide class schedule",
      "Focused guidance toward individual academic goals",
    ],
    curriculum: [
      "Initial Level Assessment & Goal Mapping",
      "Customized Lesson Plan (Quran, Arabic, Hadith, or Fiqh)",
      "Weekly Progress Review & Feedback",
    ],
    requirements: ["Open to children, youth, and adults worldwide"],
    tags: ["One-on-One", "Tuition", "Flexible", "Personalized"],
    seo: {
      title: "Special One-on-One Online Tuition",
      description: "Personalized Islamic and Quranic online classes tailored to your level and schedule.",
      keywords: ["One-on-One Islamic Tuition", "Private Quran Classes"],
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

export async function getPublicCourses(limit?: number) {
  const databaseCourses = await getDatabasePublishedCourses();
  const mappedDatabaseCourses = databaseCourses.map(toPublicCourseFromDb);
  const dbSlugs = new Set(mappedDatabaseCourses.map((course) => course.slug));
  const missingBlueprints = blueprintCourses.filter((course) => !dbSlugs.has(course.slug));
  const merged = sortPublicCourses([...missingBlueprints, ...mappedDatabaseCourses]);

  return typeof limit === "number" ? merged.slice(0, limit) : merged;
}

export async function getFeaturedPublicCourses(limit = 6) {
  const courses = await getPublicCourses();
  const featuredCourses = courses.filter((course) => course.featured);

  return (featuredCourses.length ? featuredCourses : courses).slice(0, limit);
}

export async function getPublicCourseBySlug(slug: string) {
  if (shouldUseDatabaseReads()) {
    const cachedCourses = await getPublicCourses();
    const cachedMatch = cachedCourses.find((item) => item.slug === slug);
    if (cachedMatch) {
      return cachedMatch;
    }

    try {
      const databaseCourse = await prisma.course.findFirst({
        where: {
          slug,
          status: "PUBLISHED",
        },
        include: {
          lessons: {
            select: {
              id: true,
            },
          },
          enrollments: {
            select: {
              id: true,
            },
          },
          teacher: {
            select: {
              name: true,
              image: true,
            },
          },
        },
      });

      if (databaseCourse) {
        return toPublicCourseFromDb(databaseCourse);
      }
    } catch {
      // Fall through to the initial academy content when the database is unavailable.
    }
  }

  return blueprintCourses.find((course) => course.slug === slug);
}

export async function getAdminCourses() {
  if (!isDatabaseConfigured()) {
    return [];
  }

  try {
    return await prisma.course.findMany({
      include: {
        lessons: {
          select: {
            id: true,
          },
        },
        enrollments: {
          select: {
            id: true,
          },
        },
        teacher: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });
  } catch {
    return [];
  }
}

async function ensureUniqueCourseSlug(rawSlug: string, excludeId?: string) {
  const base = normalizeSlug(rawSlug) || `course-${Date.now().toString(36)}`;
  let candidate = base;
  let counter = 2;

  while (counter <= 50) {
    const existing = await prisma.course.findFirst({
      where: {
        slug: candidate,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }

    candidate = `${base}-${counter}`;
    counter += 1;
  }

  return `${base}-${Date.now().toString(36)}`;
}

export async function createAdminCourse(input: {
  title: string;
  slug?: string;
  description: string;
  content?: string;
  localeContent?: CourseLocaleContent;
  level?: string;
  duration?: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  featured: boolean;
  price?: number;
}) {
  const title = input.title.trim();
  const slug = await ensureUniqueCourseSlug(input.slug?.trim() || title);

  return prisma.course.create({
    data: {
      title,
      slug,
      description: input.description.trim(),
      content: input.content?.trim() || null,
      localeContent: input.localeContent,
      level: input.level?.trim() || null,
      duration: input.duration?.trim() || null,
      status: input.status,
      featured: input.featured,
      price:
        typeof input.price === "number" && Number.isFinite(input.price)
          ? input.price
          : undefined,
    },
  });
}

export async function updateAdminCourse(input: {
  id: string;
  title: string;
  slug?: string;
  description: string;
  content?: string;
  localeContent?: CourseLocaleContent;
  level?: string;
  duration?: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  featured: boolean;
  price?: number;
}) {
  const title = input.title.trim();
  const slug = await ensureUniqueCourseSlug(
    input.slug?.trim() || title,
    input.id
  );

  return prisma.course.update({
    where: {
      id: input.id,
    },
    data: {
      title,
      slug,
      description: input.description.trim(),
      content: input.content?.trim() || null,
      localeContent: input.localeContent,
      level: input.level?.trim() || null,
      duration: input.duration?.trim() || null,
      status: input.status,
      featured: input.featured,
      price:
        typeof input.price === "number" && Number.isFinite(input.price)
          ? input.price
          : undefined,
    },
  });
}

export async function seedAdminCourses() {
  const count = await prisma.course.count();

  if (count > 0) {
    return;
  }

  const academyCourses = [
    {
      title: "Qaida Foundation Program",
      slug: "qaida-foundation-program",
      description:
        "A beginner course for Arabic letters, pronunciation, and smooth transition into Quran reading.",
      content: "Arabic letters\nHarakat and joining rules\nBasic reading fluency",
      localeContent: {
        title: {
          en: "Qaida Foundation Program",
          ur: "قاعدہ فاؤنڈیشن پروگرام",
          ar: "برنامج قاعدة التأسيسي",
        },
        description: {
          en: "A beginner course for Arabic letters, pronunciation, and smooth transition into Quran reading.",
          ur: "عربی حروف، درست تلفظ، اور قرآن پڑھنے کی مضبوط بنیاد کے لیے ابتدائی کورس۔",
          ar: "دورة تأسيسية للحروف العربية والنطق والانتقال السلس إلى قراءة القرآن.",
        },
        content: {
          en: "Arabic letters\nHarakat and joining rules\nBasic reading fluency",
          ur: "عربی حروف\nحرکات اور جوڑنے کے قواعد\nابتدائی روانی",
          ar: "الحروف العربية\nالحركات وقواعد الوصل\nالطلاقة الأساسية",
        },
      },
      level: "Beginner",
      duration: "6 Weeks",
      status: "PUBLISHED" as const,
      featured: true,
      price: 26,
    },
    {
      title: "Tajweed Improvement Track",
      slug: "tajweed-improvement-track",
      description:
        "A structured correction path for learners who want clearer recitation and stronger Tajweed application.",
      content: "Makharij drills\nMadd practice\nSurah recitation feedback",
      localeContent: {
        title: {
          en: "Tajweed Improvement Track",
          ur: "تجوید بہتری کورس",
          ar: "مسار تحسين التجويد",
        },
        description: {
          en: "A structured correction path for learners who want clearer recitation and stronger Tajweed application.",
          ur: "ان طلبہ کے لیے منظم اصلاحی راستہ جو بہتر قرأت اور مضبوط تجویدی اطلاق چاہتے ہیں۔",
          ar: "مسار تصحيحي منظم للمتعلمين الراغبين في تلاوة أوضح وتطبيق أقوى للتجويد.",
        },
        content: {
          en: "Makharij drills\nMadd practice\nSurah recitation feedback",
          ur: "مخارج کی مشق\nمد کی مشق\nسورہ قرأت فیڈ بیک",
          ar: "تدريبات المخارج\nتدريب المدود\nملاحظات على تلاوة السور",
        },
      },
      level: "Intermediate",
      duration: "8 Weeks",
      status: "PUBLISHED" as const,
      featured: true,
      price: 52,
    },
    {
      title: "Hifz Support & Revision Circle",
      slug: "hifz-support-revision-circle",
      description:
        "Support for memorization students with sabaq planning, revision discipline, and teacher accountability.",
      content: "Sabaq planning\nRevision checkpoints\nParent progress guidance",
      localeContent: {
        title: {
          en: "Hifz Support & Revision Circle",
          ur: "حفظ سپورٹ اور دہرائی حلقہ",
          ar: "حلقة دعم الحفظ والمراجعة",
        },
        description: {
          en: "Support for memorization students with sabaq planning, revision discipline, and teacher accountability.",
          ur: "حفظ کے طلبہ کے لیے سبق پلاننگ، دہرائی نظم، اور استاد کی نگرانی کے ساتھ معاونت۔",
          ar: "دعم لطلاب الحفظ من خلال تخطيط الدرس والانضباط في المراجعة ومتابعة المعلم.",
        },
        content: {
          en: "Sabaq planning\nRevision checkpoints\nParent progress guidance",
          ur: "سبق پلاننگ\nدہرائی چیک پوائنٹس\nوالدین کے لیے پیش رفت رہنمائی",
          ar: "تخطيط الدرس\nنقاط متابعة المراجعة\nإرشاد أولياء الأمور حول التقدم",
        },
      },
      level: "All Levels",
      duration: "Ongoing",
      status: "PUBLISHED" as const,
      featured: false,
      price: 78,
    },
  ];

  for (const course of academyCourses) {
    await createAdminCourse(course);
  }
}
export async function deleteAdminCourse(id: string) {
  return prisma.course.delete({
    where: {
      id,
    },
  });
}

