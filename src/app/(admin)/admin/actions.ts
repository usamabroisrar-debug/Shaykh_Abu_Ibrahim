"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { getInlineLanguageLabelValues } from "@/lib/content-localization";
import { prisma } from "@/lib/prisma";
import { isSafeUrl, logSecurityEvent } from "@/lib/security";
import { getUploadTitle, savePrivateUploadedFile, saveUploadedFile } from "@/lib/upload-storage";
import {
  updateHomepageHeroSettings,
  updateSiteSettings,
} from "@/services/settings/site-settings.service";
import {
  deleteDailyGuidanceSlide,
  reorderDailyGuidanceSlide,
  toggleDailyGuidanceSlide,
  upsertDailyGuidanceSlide,
  type DailySlideCategory,
} from "@/services/slider/daily-slider.service";
import {
  deleteAdminReminder,
  getAdminReminders,
  toggleAdminReminderStatus,
  upsertAdminReminder,
  type DailyReminderCategory,
  type DailyReminderRecord,
} from "@/services/reminder/daily-reminder.service";
import {
  createLiveClassSession,
  updateLiveClassSession,
} from "@/services/live-class/live-class.service";
import {
  cancelLiveClassNotifications,
  scheduleLiveClassNotifications,
} from "@/services/live-class/live-class-notifications.service";
import {
  normalizeLiveClassDuration,
  normalizeLiveClassStatus,
  parseLiveClassDateInput,
  parseTimezoneOffsetMinutes,
} from "@/lib/live-class-validation";
import {
  createAdminBlog,
  deleteAdminBlog,
  updateAdminBlog,
} from "@/services/blog/blog.service";
import {
  createAdminBook,
  deleteAdminBook,
  getAdminBooks,
  syncBookEditions,
  updateAdminBook,
  type BookEditionUpsertInput,
} from "@/services/book/book.service";
import {
  adminLinkGuardianToStudent,
  adminRevokeGuardianLink,
} from "@/services/lms/parent-portal.service";
import { createRecurringLiveClassSeries } from "@/services/live-class/timetable.service";
import {
  createCourseResource,
  createStudentProgressReport,
} from "@/services/lms/lms-academic.service";
import { validateBookCategoryInput, type BookEditionLang } from "@/data/books";
import {
  createAdminCourse,
  deleteAdminCourse,
  getAdminCourses,
  updateAdminCourse,
} from "@/services/course/course.service";
import {
  COURSE_CATEGORY_OPTIONS,
  validateCourseStringListInput,
  validateCourseStructuredInfo,
  validateCurriculumModulesInput,
  type CourseCurriculumModule,
  type CourseStructuredInfo,
} from "@/data/courses";
import {
  discardHomepageCmsDraft,
  publishHomepageCms,
  restorePreviousHomepageCms,
  saveHomepageCmsDraft,
  validateHomepageCmsConfig,
  type HomepageCmsConfig,
} from "@/services/settings/homepage-cms.service";
import { issueCertificate } from "@/services/certificate/certificate.service";
import { normalizeSlug } from "@/utils/slug";

function cleanValue(value: FormDataEntryValue | null) {
  return String(value || "").trim();
}

function requireAtLeastOne(...values: string[]) {
  return values.some((value) => value.trim().length > 0);
}

function buildLocaleField(english: string, urdu: string, arabic = "") {
  return {
    en: english.trim(),
    ur: urdu.trim(),
    ar: arabic.trim(),
  };
}

function pickStorageText(english: string, urdu: string, arabic = "") {
  return english.trim() || urdu.trim() || arabic.trim();
}

function isUploadStorageError(error: unknown): boolean {
  const code = error instanceof Error ? error.message : "";
  return code === "UPLOAD_STORAGE_UNAVAILABLE" || code === "BLOB_UPLOAD_FAILED";
}

async function resolveAdminUpload(
  entry: FormDataEntryValue | null,
  folder: string,
  fallbackError: string,
  view: string
) {
  try {
    return await saveUploadedFile(entry, folder);
  } catch (error) {
    if (isUploadStorageError(error)) {
      redirect(buildAdminRedirect("error=upload-storage-unavailable", view));
    }
    redirect(buildAdminRedirect(`error=${fallbackError}`, view));
  }
}

function readLocaleInputs(formData: FormData, baseName: string) {
  const english = cleanValue(formData.get(`${baseName}En`)) || cleanValue(formData.get(baseName));
  const urdu = cleanValue(formData.get(`${baseName}Ur`)) || cleanValue(formData.get(`${baseName}Urdu`));
  const arabic = cleanValue(formData.get(`${baseName}Ar`)) || cleanValue(formData.get(`${baseName}Arabic`));

  if (english || urdu || arabic) {
    return {
      en: english,
      ur: urdu,
      ar: arabic,
    };
  }

  return splitExistingLocaleText(cleanValue(formData.get(baseName)));
}

function splitExistingLocaleText(value: string) {
  const parts = getInlineLanguageLabelValues(value);
  const hasParts = hasLocaleParts(parts);

  return {
    en: parts.en?.trim() || (!hasParts ? value.trim() : ""),
    ur: parts.ur?.trim() || "",
    ar: parts.ar?.trim() || "",
  };
}

function titleFromFile(value: FormDataEntryValue | null) {
  return getUploadTitle(value);
}

function hasLocaleParts(value: Partial<Record<"en" | "ur" | "ar" | "default", string>>) {
  return Boolean(value.en || value.ur || value.ar || value.default);
}

function resolveCategory(
  selectedCategory: FormDataEntryValue | null,
  customCategory: FormDataEntryValue | null,
  fallback: string
) {
  const custom = cleanValue(customCategory);

  if (custom) {
    return custom;
  }

  const selected = cleanValue(selectedCategory);
  return selected && selected !== "CUSTOM" ? selected : fallback;
}

function buildAdminRedirect(search: string, view?: string) {
  const params = new URLSearchParams(search);

  if (view) {
    params.set("view", view);
  }

  return `/admin?${params.toString()}`;
}

async function requireAdminAccess() {
  const session = await auth();

  if (!session?.user?.id || !["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(session.user.role)) {
    redirect("/login?next=/admin");
  }

  return session.user;
}

async function requireFullAdminAccess() {
  const session = await auth();

  if (!session?.user?.id || !["SUPER_ADMIN", "ADMIN"].includes(session.user.role)) {
    if (session?.user?.id) {
      logSecurityEvent({
        action: "admin.privileged_action",
        outcome: "DENIED",
        actorId: session.user.id,
        actorRole: session.user.role,
        detail: "insufficient_admin_role",
      });
    }
    redirect("/admin?error=forbidden");
  }

  return session.user;
}

export async function createBlogAction(formData: FormData) {
  const user = await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "blogs";
  const title = cleanValue(formData.get("title"));
  const titleUrdu = cleanValue(formData.get("titleUrdu"));
  const titleArabic = cleanValue(formData.get("titleArabic"));
  const excerpt = cleanValue(formData.get("excerpt"));
  const excerptUrdu = cleanValue(formData.get("excerptUrdu"));
  const excerptArabic = cleanValue(formData.get("excerptArabic"));
  const content = cleanValue(formData.get("content"));
  const contentUrdu = cleanValue(formData.get("contentUrdu"));
  const contentArabic = cleanValue(formData.get("contentArabic"));
  const seoTitle = cleanValue(formData.get("seoTitle"));
  const seoTitleUrdu = cleanValue(formData.get("seoTitleUrdu"));
  const seoTitleArabic = cleanValue(formData.get("seoTitleArabic"));
  const seoDescription = cleanValue(formData.get("seoDescription"));
  const seoDescriptionUrdu = cleanValue(formData.get("seoDescriptionUrdu"));
  const seoDescriptionArabic = cleanValue(formData.get("seoDescriptionArabic"));
  const scheduledForRaw = cleanValue(formData.get("scheduledFor"));
  const primaryLanguageRaw = cleanValue(formData.get("primaryLanguage"));
  const primaryLanguage =
    primaryLanguageRaw === "ur" || primaryLanguageRaw === "ar"
      ? primaryLanguageRaw
      : "en";

  if (
    !requireAtLeastOne(title, titleUrdu, titleArabic) ||
    !requireAtLeastOne(excerpt, excerptUrdu, excerptArabic) ||
    !requireAtLeastOne(content, contentUrdu, contentArabic)
  ) {
    redirect(buildAdminRedirect("error=blog-create-failed", view));
  }

  let featuredImage = "";
  const featuredImageFile = formData.get("featuredImageFile");
  const featuredImageUrl = cleanValue(formData.get("featuredImageUrl"));

  if (featuredImageFile instanceof File && featuredImageFile.size > 0) {
    const saved = await resolveAdminUpload(
      featuredImageFile,
      "blogs",
      "blog-create-failed",
      view
    );
    if (!saved) {
      redirect(buildAdminRedirect("error=blog-create-failed", view));
    }
    featuredImage = saved.url;
  } else if (featuredImageUrl) {
    if (!isSafeUrl(featuredImageUrl)) {
      redirect(buildAdminRedirect("error=blog-create-failed", view));
    }
    featuredImage = featuredImageUrl;
  }

  const parsedSchedule = scheduledForRaw ? new Date(scheduledForRaw) : null;
  const scheduledFor =
    parsedSchedule && !Number.isNaN(parsedSchedule.getTime())
      ? parsedSchedule.toISOString()
      : undefined;

  try {
    await createAdminBlog({
      title: pickStorageText(title, titleUrdu, titleArabic),
      slug: cleanValue(formData.get("slug")),
      excerpt: pickStorageText(excerpt, excerptUrdu, excerptArabic),
      content: pickStorageText(content, contentUrdu, contentArabic),
      localeContent: {
        title: buildLocaleField(title, titleUrdu, titleArabic),
        excerpt: buildLocaleField(excerpt, excerptUrdu, excerptArabic),
        content: buildLocaleField(content, contentUrdu, contentArabic),
        seoTitle: buildLocaleField(seoTitle, seoTitleUrdu, seoTitleArabic),
        seoDescription: buildLocaleField(
          seoDescription,
          seoDescriptionUrdu,
          seoDescriptionArabic
        ),
        featuredImage: featuredImage || undefined,
        scheduledFor,
        primaryLanguage,
      },
      categoryName: resolveCategory(
        formData.get("categoryName"),
        formData.get("customCategoryName"),
        "Islamic Reformative & Educational Articles"
      ),
      status: cleanValue(formData.get("status")) as
        | "DRAFT"
        | "PUBLISHED"
        | "ARCHIVED",
      authorId: user.id,
    });
  } catch {
    redirect(buildAdminRedirect("error=blog-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/admin");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=blog-created", view));
}

export async function deleteBlogAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "blogs";

  try {
    await deleteAdminBlog(String(formData.get("id") || ""));
  } catch {
    redirect(buildAdminRedirect("error=blog-delete-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/admin");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=blog-deleted", view));
}

export async function updateBlogAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "blogs";

  try {
    const titleParts = readLocaleInputs(formData, "title");
    const excerptParts = readLocaleInputs(formData, "excerpt");
    const contentParts = readLocaleInputs(formData, "content");
    const seoTitleParts = readLocaleInputs(formData, "seoTitle");
    const seoDescriptionParts = readLocaleInputs(formData, "seoDescription");
    const scheduledForRaw = cleanValue(formData.get("scheduledFor"));
    const primaryLanguageRaw = cleanValue(formData.get("primaryLanguage"));
    const primaryLanguage =
      primaryLanguageRaw === "ur" || primaryLanguageRaw === "ar"
        ? primaryLanguageRaw
        : "en";

    if (
      !requireAtLeastOne(titleParts.en, titleParts.ur, titleParts.ar) ||
      !requireAtLeastOne(excerptParts.en, excerptParts.ur, excerptParts.ar) ||
      !requireAtLeastOne(contentParts.en, contentParts.ur, contentParts.ar)
    ) {
      redirect(buildAdminRedirect("error=blog-create-failed", view));
    }

    let featuredImage = cleanValue(formData.get("existingFeaturedImage"));
    const featuredImageFile = formData.get("featuredImageFile");
    const featuredImageUrl = cleanValue(formData.get("featuredImageUrl"));

    if (featuredImageFile instanceof File && featuredImageFile.size > 0) {
      const saved = await resolveAdminUpload(
        featuredImageFile,
        "blogs",
        "blog-create-failed",
        view
      );
      if (!saved) {
        redirect(buildAdminRedirect("error=blog-create-failed", view));
      }
      featuredImage = saved.url;
    } else if (featuredImageUrl) {
      if (!isSafeUrl(featuredImageUrl)) {
        redirect(buildAdminRedirect("error=blog-create-failed", view));
      }
      featuredImage = featuredImageUrl;
    }

    const parsedSchedule = scheduledForRaw ? new Date(scheduledForRaw) : null;
    const scheduledFor =
      parsedSchedule && !Number.isNaN(parsedSchedule.getTime())
        ? parsedSchedule.toISOString()
        : undefined;

    await updateAdminBlog({
      id: cleanValue(formData.get("id")),
      title: pickStorageText(titleParts.en, titleParts.ur, titleParts.ar),
      slug: cleanValue(formData.get("slug")),
      excerpt: pickStorageText(excerptParts.en, excerptParts.ur, excerptParts.ar),
      content: pickStorageText(contentParts.en, contentParts.ur, contentParts.ar),
      localeContent: {
        title: buildLocaleField(titleParts.en, titleParts.ur, titleParts.ar),
        excerpt: buildLocaleField(excerptParts.en, excerptParts.ur, excerptParts.ar),
        content: buildLocaleField(contentParts.en, contentParts.ur, contentParts.ar),
        seoTitle: buildLocaleField(
          seoTitleParts.en,
          seoTitleParts.ur,
          seoTitleParts.ar
        ),
        seoDescription: buildLocaleField(
          seoDescriptionParts.en,
          seoDescriptionParts.ur,
          seoDescriptionParts.ar
        ),
        featuredImage: featuredImage || undefined,
        scheduledFor,
        primaryLanguage,
      },
      categoryName: resolveCategory(
        formData.get("categoryName"),
        formData.get("customCategoryName"),
        "Islamic Reformative & Educational Articles"
      ),
      status: cleanValue(formData.get("status")) as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    });
  } catch {
    redirect(buildAdminRedirect("error=blog-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/admin");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=blog-created", view));
}

export async function createCourseAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "courses";
  const title = cleanValue(formData.get("title"));
  const titleUrdu = cleanValue(formData.get("titleUrdu"));
  const titleArabic = cleanValue(formData.get("titleArabic"));
  const description = cleanValue(formData.get("description"));
  const descriptionUrdu = cleanValue(formData.get("descriptionUrdu"));
  const descriptionArabic = cleanValue(formData.get("descriptionArabic"));
  const content = cleanValue(formData.get("content"));
  const contentUrdu = cleanValue(formData.get("contentUrdu"));
  const contentArabic = cleanValue(formData.get("contentArabic"));
  const whatsappMessage = cleanValue(formData.get("whatsappMessage"));
  const whatsappMessageUrdu = cleanValue(formData.get("whatsappMessageUrdu"));
  const displayOrderRaw = cleanValue(formData.get("displayOrder"));
  const displayOrder = displayOrderRaw ? Number(displayOrderRaw) : undefined;

  if (
    !requireAtLeastOne(title, titleUrdu, titleArabic) ||
    !requireAtLeastOne(description, descriptionUrdu, descriptionArabic) ||
    !requireAtLeastOne(content, contentUrdu, contentArabic)
  ) {
    redirect(buildAdminRedirect("error=course-create-failed", view));
  }

  let courseImage = "";
  const imageFile = formData.get("imageFile");
  const imageUrl = cleanValue(formData.get("imageUrl"));
  if (imageFile instanceof File && imageFile.size > 0) {
    const saved = await resolveAdminUpload(
      imageFile,
      "courses",
      "course-create-failed",
      view
    );
    if (!saved) {
      redirect(buildAdminRedirect("error=course-create-failed", view));
    }
    courseImage = saved.url;
  } else if (imageUrl) {
    if (!isSafeUrl(imageUrl)) {
      redirect(buildAdminRedirect("error=course-create-failed", view));
    }
    courseImage = imageUrl;
  }

  try {
    await createAdminCourse({
      title: pickStorageText(title, titleUrdu, titleArabic),
      slug: cleanValue(formData.get("slug")),
      description: pickStorageText(description, descriptionUrdu, descriptionArabic),
      content: pickStorageText(content, contentUrdu, contentArabic),
      localeContent: {
        title: buildLocaleField(title, titleUrdu, titleArabic),
        description: buildLocaleField(description, descriptionUrdu, descriptionArabic),
        content: buildLocaleField(content, contentUrdu, contentArabic),
        image: courseImage || undefined,
        order:
          typeof displayOrder === "number" && Number.isFinite(displayOrder)
            ? displayOrder
            : undefined,
        whatsappMessage: buildLocaleField(whatsappMessage, whatsappMessageUrdu, ""),
      },
      level: cleanValue(formData.get("level")),
      duration: cleanValue(formData.get("duration")),
      status: cleanValue(formData.get("status")) as
        | "DRAFT"
        | "PUBLISHED"
        | "ARCHIVED",
      featured: formData.get("featured") === "on",
      price: Number(formData.get("price") || 0),
    });
  } catch {
    redirect(buildAdminRedirect("error=course-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admin");
  updateTag("public-courses");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=course-created", view));
}

export async function deleteCourseAction(formData: FormData) {
  const user = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "courses";
  const courseId = String(formData.get("id") || "");

  try {
    await deleteAdminCourse(courseId);
    logSecurityEvent({
      action: "admin.course_delete",
      outcome: "SUCCESS",
      actorId: user.id,
      actorRole: user.role,
      targetType: "course",
      targetId: courseId,
    });
  } catch {
    redirect(buildAdminRedirect("error=course-delete-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admin");
  updateTag("public-courses");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=course-deleted", view));
}

export async function updateCourseAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "courses";

  try {
    const titleParts = readLocaleInputs(formData, "title");
    const descriptionParts = readLocaleInputs(formData, "description");
    const contentParts = readLocaleInputs(formData, "content");
    const whatsappParts = readLocaleInputs(formData, "whatsappMessage");
    const displayOrderRaw = cleanValue(formData.get("displayOrder"));
    const displayOrder = displayOrderRaw ? Number(displayOrderRaw) : undefined;

    const removeImage = formData.get("removeImage") === "true";
    let courseImage = removeImage ? "" : cleanValue(formData.get("existingImage"));
    const imageFile = formData.get("imageFile");
    const imageUrl = cleanValue(formData.get("imageUrl"));
    if (imageFile instanceof File && imageFile.size > 0) {
      const saved = await resolveAdminUpload(
        imageFile,
        "courses",
        "course-create-failed",
        view
      );
      if (!saved) {
        redirect(buildAdminRedirect("error=course-create-failed", view));
      }
      courseImage = saved.url;
    } else if (imageUrl) {
      if (!isSafeUrl(imageUrl)) {
        redirect(buildAdminRedirect("error=course-create-failed", view));
      }
      courseImage = imageUrl;
    }

    await updateAdminCourse({
      id: cleanValue(formData.get("id")),
      title: pickStorageText(titleParts.en, titleParts.ur, titleParts.ar),
      slug: cleanValue(formData.get("slug")),
      description: pickStorageText(descriptionParts.en, descriptionParts.ur, descriptionParts.ar),
      content: pickStorageText(contentParts.en, contentParts.ur, contentParts.ar),
      localeContent: {
        title: buildLocaleField(titleParts.en, titleParts.ur, titleParts.ar),
        description: buildLocaleField(descriptionParts.en, descriptionParts.ur, descriptionParts.ar),
        content: buildLocaleField(contentParts.en, contentParts.ur, contentParts.ar),
        image: courseImage || undefined,
        order:
          typeof displayOrder === "number" && Number.isFinite(displayOrder)
            ? displayOrder
            : undefined,
        whatsappMessage: buildLocaleField(
          whatsappParts.en,
          whatsappParts.ur,
          whatsappParts.ar
        ),
      },
      level: cleanValue(formData.get("level")),
      duration: cleanValue(formData.get("duration")),
      status: cleanValue(formData.get("status")) as "DRAFT" | "PUBLISHED" | "ARCHIVED",
      featured: formData.get("featured") === "on",
      price: Number(formData.get("price") || 0),
    });
  } catch {
    redirect(buildAdminRedirect("error=course-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admin");
  updateTag("public-courses");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=course-created", view));
}

export async function toggleCourseStatusAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "courses";
  const id = cleanValue(formData.get("id"));
  const nextStatus = cleanValue(formData.get("nextStatus")) as
    | "PUBLISHED"
    | "DRAFT";

  if (!id || (nextStatus !== "PUBLISHED" && nextStatus !== "DRAFT")) {
    redirect(buildAdminRedirect("error=course-create-failed", view));
  }

  try {
    await prisma.course.update({
      where: { id },
      data: { status: nextStatus },
    });
  } catch {
    redirect(buildAdminRedirect("error=course-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admin");
  updateTag("public-courses");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=course-created", view));
}

export async function createBookAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "books";
  const bookFile = formData.get("bookFile");
  const coverFile = formData.get("coverFile");
  const detectedTitle = titleFromFile(bookFile);
  const titleParts = readLocaleInputs(formData, "title");
  const storageTitle = pickStorageText(titleParts.en, titleParts.ur, titleParts.ar) || detectedTitle;
  const summary =
    cleanValue(formData.get("summary")) ||
    (storageTitle ? `Study resource for ${storageTitle}.` : "");
  const summaryUrdu = cleanValue(formData.get("summaryUrdu"));
  const summaryArabic = cleanValue(formData.get("summaryArabic"));
  const featuredNote = cleanValue(formData.get("featuredNote"));
  const featuredNoteUrdu = cleanValue(formData.get("featuredNoteUrdu"));
  const featuredNoteArabic = cleanValue(formData.get("featuredNoteArabic"));

  if (!requireAtLeastOne(titleParts.en, titleParts.ur, titleParts.ar, storageTitle)) {
    redirect(buildAdminRedirect("error=book-create-failed", view));
  }

  const categoryCheck = validateBookCategoryInput(cleanValue(formData.get("category")) || "Quran");
  if (!categoryCheck.ok) {
    redirect(buildAdminRedirect("error=book-create-failed", view));
  }

  try {
    const uploadedFile = await saveUploadedFile(bookFile, "books/files");
    const uploadedCover = await saveUploadedFile(coverFile, "books/covers");
    const fileUrl = uploadedFile?.url || cleanValue(formData.get("fileUrl"));
    const coverUrl = uploadedCover?.url || cleanValue(formData.get("coverUrl"));

    if ((fileUrl && !isSafeUrl(fileUrl)) || (coverUrl && !isSafeUrl(coverUrl))) {
      redirect(buildAdminRedirect("error=book-create-failed", view));
    }

    await createAdminBook({
      title: storageTitle,
      slug: cleanValue(formData.get("slug")),
      author: cleanValue(formData.get("author")),
      language: cleanValue(formData.get("language")),
      category: categoryCheck.value,
      format: cleanValue(formData.get("format")) || "PDF Guide",
      pages: Number(formData.get("pages") || 1),
      summary: pickStorageText(summary, summaryUrdu, summaryArabic),
      featuredNote: pickStorageText(featuredNote, featuredNoteUrdu, featuredNoteArabic),
      fileUrl,
      coverUrl,
      localeContent: {
        title: buildLocaleField(titleParts.en || storageTitle, titleParts.ur, titleParts.ar),
        summary: buildLocaleField(summary, summaryUrdu, summaryArabic),
        featuredNote: buildLocaleField(featuredNote, featuredNoteUrdu, featuredNoteArabic),
      },
      status: cleanValue(formData.get("status")) as
        | "DRAFT"
        | "PUBLISHED"
        | "ARCHIVED",
    });
  } catch (error) {
    console.error("Book create failed", error);
    if (isUploadStorageError(error)) {
      redirect(buildAdminRedirect("error=upload-storage-unavailable", view));
    }
    redirect(buildAdminRedirect("error=book-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/books");
  revalidatePath("/admin");
  updateTag("public-books");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=book-created", view));
}

export async function deleteBookAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "books";

  try {
    await deleteAdminBook(String(formData.get("id") || ""));
  } catch {
    redirect(buildAdminRedirect("error=book-delete-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/books");
  revalidatePath("/admin");
  updateTag("public-books");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=book-deleted", view));
}

export async function updateBookAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "books";

  try {
    const bookFile = formData.get("bookFile");
    const coverFile = formData.get("coverFile");
    const uploadedFile = await saveUploadedFile(bookFile, "books/files");
    const uploadedCover = await saveUploadedFile(coverFile, "books/covers");
    const titleParts = readLocaleInputs(formData, "title");
    const storageTitle =
      pickStorageText(titleParts.en, titleParts.ur, titleParts.ar) || titleFromFile(bookFile);
    const summaryParts = readLocaleInputs(formData, "summary");
    const featuredNoteParts = readLocaleInputs(formData, "featuredNote");
    const summary =
      pickStorageText(summaryParts.en, summaryParts.ur, summaryParts.ar) ||
      (storageTitle ? `Study resource for ${storageTitle}.` : "Study resource for academy students.");
    const fileUrl = uploadedFile?.url || cleanValue(formData.get("fileUrl"));
    const coverUrl = uploadedCover?.url || cleanValue(formData.get("coverUrl"));

    if ((fileUrl && !isSafeUrl(fileUrl)) || (coverUrl && !isSafeUrl(coverUrl))) {
      redirect(buildAdminRedirect("error=book-create-failed", view));
    }

    const categoryCheck = validateBookCategoryInput(cleanValue(formData.get("category")) || "Quran");
    if (!categoryCheck.ok) {
      redirect(buildAdminRedirect("error=book-create-failed", view));
    }

    await updateAdminBook({
      id: cleanValue(formData.get("id")),
      title: storageTitle,
      slug: cleanValue(formData.get("slug")),
      author: cleanValue(formData.get("author")),
      language: cleanValue(formData.get("language")),
      category: categoryCheck.value,
      format: cleanValue(formData.get("format")) || "PDF Guide",
      pages: Number(formData.get("pages") || 1),
      summary,
      featuredNote: cleanValue(formData.get("featuredNote")),
      fileUrl,
      coverUrl,
      localeContent: {
        title: buildLocaleField(titleParts.en, titleParts.ur, titleParts.ar),
        summary: buildLocaleField(summaryParts.en || summary, summaryParts.ur, summaryParts.ar),
        featuredNote: buildLocaleField(
          featuredNoteParts.en,
          featuredNoteParts.ur,
          featuredNoteParts.ar
        ),
      },
      status: cleanValue(formData.get("status")) as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    });
  } catch (error) {
    console.error("Book update failed", error);
    if (isUploadStorageError(error)) {
      redirect(buildAdminRedirect("error=upload-storage-unavailable", view));
    }
    redirect(buildAdminRedirect("error=book-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/books");
  revalidatePath("/admin");
  updateTag("public-books");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=book-created", view));
}

export async function saveSiteSettingsAction(formData: FormData) {
  await requireFullAdminAccess();
  const view = "settings";

  let logoSrc =
    cleanValue(formData.get("logoSrc")) || "/images/logo-transparent.webp";
  const logoFile = formData.get("logoFile");
  if (logoFile instanceof File && logoFile.size > 0) {
    const saved = await resolveAdminUpload(
      logoFile,
      "branding",
      "settings-save-failed",
      view
    );
    if (!saved) {
      redirect(buildAdminRedirect("error=settings-save-failed", view));
    }
    logoSrc = saved.url;
  } else if (!isSafeUrl(logoSrc)) {
    redirect(buildAdminRedirect("error=settings-save-failed", view));
  }

  try {

    await updateSiteSettings({
      brandName: buildLocaleField(
        cleanValue(formData.get("brandName")),
        cleanValue(formData.get("brandNameUrdu")),
        cleanValue(formData.get("brandNameArabic"))
      ),
      subtitle: buildLocaleField(
        cleanValue(formData.get("subtitle")),
        cleanValue(formData.get("subtitleUrdu")),
        cleanValue(formData.get("subtitleArabic"))
      ),
      description: buildLocaleField(
        cleanValue(formData.get("description")),
        cleanValue(formData.get("descriptionUrdu")),
        cleanValue(formData.get("descriptionArabic"))
      ),
      footerText: buildLocaleField(
        cleanValue(formData.get("footerText")),
        cleanValue(formData.get("footerTextUrdu")),
        cleanValue(formData.get("footerTextArabic"))
      ),
      logoSrc,
      contact: {
        email: cleanValue(formData.get("contactEmail")),
        phone: cleanValue(formData.get("contactPhone")),
        whatsappNumber: cleanValue(formData.get("whatsappNumber")),
        whatsappDisplay: cleanValue(formData.get("whatsappDisplay")),
      },
      seo: {
        defaultTitle: cleanValue(formData.get("seoDefaultTitle")),
        defaultDescription: cleanValue(formData.get("seoDefaultDescription")),
        keywords: cleanValue(formData.get("seoKeywords")),
      },
      homepageSections: {
        showSlider: formData.get("showSlider") === "on",
        showCourses: formData.get("showCourses") === "on",
        showArticles: formData.get("showArticles") === "on",
        showAskQuestion: formData.get("showAskQuestion") === "on",
      },
      socials: {
        youtube: cleanValue(formData.get("youtube")),
        facebook: cleanValue(formData.get("facebook")),
        instagram: cleanValue(formData.get("instagram")),
        tiktok: cleanValue(formData.get("tiktok")),
        whatsapp: cleanValue(formData.get("whatsapp")),
        whatsappChat: cleanValue(formData.get("whatsappChat")),
      },
    });
  } catch {
    redirect(buildAdminRedirect("error=settings-save-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/admin");
  redirect(buildAdminRedirect("success=settings-saved", view));
}

export async function toggleBlogStatusAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "blogs";
  const id = cleanValue(formData.get("id"));
  const nextStatus = cleanValue(formData.get("nextStatus")) as
    | "PUBLISHED"
    | "DRAFT";

  if (!id || (nextStatus !== "PUBLISHED" && nextStatus !== "DRAFT")) {
    redirect(buildAdminRedirect("error=blog-create-failed", view));
  }

  try {
    await prisma.blog.update({
      where: { id },
      data: { status: nextStatus },
    });
  } catch {
    redirect(buildAdminRedirect("error=blog-create-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/admin");
  updateTag("public-search-catalog");
  redirect(buildAdminRedirect("success=blog-created", view));
}

export async function saveHomepageHeroSettingsAction(formData: FormData) {
  await requireAdminAccess();
  const view = "settings";

  try {
    await updateHomepageHeroSettings({
      badge: buildLocaleField(
        cleanValue(formData.get("badge")),
        cleanValue(formData.get("badgeUrdu")),
        cleanValue(formData.get("badgeArabic"))
      ),
      title: buildLocaleField(
        cleanValue(formData.get("title")),
        cleanValue(formData.get("titleUrdu")),
        cleanValue(formData.get("titleArabic"))
      ),
      description: buildLocaleField(
        cleanValue(formData.get("description")),
        cleanValue(formData.get("descriptionUrdu")),
        cleanValue(formData.get("descriptionArabic"))
      ),
      miniHighlights: buildLocaleField(
        cleanValue(formData.get("miniHighlights")),
        cleanValue(formData.get("miniHighlightsUrdu")),
        cleanValue(formData.get("miniHighlightsArabic"))
      ),
      highlights: buildLocaleField(
        cleanValue(formData.get("highlights")),
        cleanValue(formData.get("highlightsUrdu")),
        cleanValue(formData.get("highlightsArabic"))
      ),
      primaryAction: buildLocaleField(
        cleanValue(formData.get("primaryAction")),
        cleanValue(formData.get("primaryActionUrdu")),
        cleanValue(formData.get("primaryActionArabic"))
      ),
      secondaryAction: buildLocaleField(
        cleanValue(formData.get("secondaryAction")),
        cleanValue(formData.get("secondaryActionUrdu")),
        cleanValue(formData.get("secondaryActionArabic"))
      ),
      trusted: buildLocaleField(
        cleanValue(formData.get("trusted")),
        cleanValue(formData.get("trustedUrdu")),
        cleanValue(formData.get("trustedArabic"))
      ),
      curriculum: buildLocaleField(
        cleanValue(formData.get("curriculum")),
        cleanValue(formData.get("curriculumUrdu")),
        cleanValue(formData.get("curriculumArabic"))
      ),
      teachers: buildLocaleField(
        cleanValue(formData.get("teachers")),
        cleanValue(formData.get("teachersUrdu")),
        cleanValue(formData.get("teachersArabic"))
      ),
      stats: [
        {
          label: buildLocaleField(
            cleanValue(formData.get("statLabel1")),
            cleanValue(formData.get("statLabel1Urdu")),
            cleanValue(formData.get("statLabel1Arabic"))
          ),
          value: cleanValue(formData.get("statValue1")) || "12+",
        },
        {
          label: buildLocaleField(
            cleanValue(formData.get("statLabel2")),
            cleanValue(formData.get("statLabel2Urdu")),
            cleanValue(formData.get("statLabel2Arabic"))
          ),
          value: cleanValue(formData.get("statValue2")) || "500+",
        },
        {
          label: buildLocaleField(
            cleanValue(formData.get("statLabel3")),
            cleanValue(formData.get("statLabel3Urdu")),
            cleanValue(formData.get("statLabel3Arabic"))
          ),
          value: cleanValue(formData.get("statValue3")) || "100%",
        },
      ],
      certificate: buildLocaleField(
        cleanValue(formData.get("certificate")),
        cleanValue(formData.get("certificateUrdu")),
        cleanValue(formData.get("certificateArabic"))
      ),
      certificateDetail: buildLocaleField(
        cleanValue(formData.get("certificateDetail")),
        cleanValue(formData.get("certificateDetailUrdu")),
        cleanValue(formData.get("certificateDetailArabic"))
      ),
      liveClasses: buildLocaleField(
        cleanValue(formData.get("liveClasses")),
        cleanValue(formData.get("liveClassesUrdu")),
        cleanValue(formData.get("liveClassesArabic"))
      ),
      liveDetail: buildLocaleField(
        cleanValue(formData.get("liveDetail")),
        cleanValue(formData.get("liveDetailUrdu")),
        cleanValue(formData.get("liveDetailArabic"))
      ),
      verified: buildLocaleField(
        cleanValue(formData.get("verified")),
        cleanValue(formData.get("verifiedUrdu")),
        cleanValue(formData.get("verifiedArabic"))
      ),
      imageAlt: buildLocaleField(
        cleanValue(formData.get("imageAlt")),
        cleanValue(formData.get("imageAltUrdu")),
        cleanValue(formData.get("imageAltArabic"))
      ),
      imageSrc: cleanValue(formData.get("imageSrc")) || "/images/hero.webp",
    });
  } catch {
    redirect(buildAdminRedirect("error=hero-save-failed", view));
  }

  revalidatePath("/");
  revalidatePath("/admin");
  redirect(buildAdminRedirect("success=hero-saved", view));
}

export async function issueCertificateAction(formData: FormData) {
  const user = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const studentEmail = cleanValue(formData.get("studentEmail"));
  const courseId = cleanValue(formData.get("courseId"));
  const issuedAtValue = cleanValue(formData.get("issuedAt"));

  if (!studentEmail || !courseId) {
    redirect(buildAdminRedirect("error=certificate-issue-failed", view));
  }

  try {
    const cert = await issueCertificate({
      studentEmail,
      courseId,
      issuedById: user.id,
      issuedAt: issuedAtValue ? new Date(issuedAtValue) : undefined,
    });
    logSecurityEvent({
      action: "admin.certificate_issue",
      outcome: "SUCCESS",
      actorId: user.id,
      actorRole: user.role,
      targetType: "certificate",
      targetId: cert.id,
    });
  } catch {
    redirect(buildAdminRedirect("error=certificate-issue-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  redirect(buildAdminRedirect("success=certificate-issued", view));
}

export async function updateAdmissionStatusAction(formData: FormData) {
  const user = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const id = cleanValue(formData.get("id"));
  const status = cleanValue(formData.get("status")) as
    | "NEW"
    | "REVIEWING"
    | "APPROVED"
    | "WAITLISTED"
    | "REJECTED";

  if (!id || !status) {
    redirect(buildAdminRedirect("error=admission-status-failed", view));
  }

  try {
    await prisma.admission.update({
      where: { id },
      data: { status },
    });
    logSecurityEvent({
      action: "admin.admission_status_update",
      outcome: "SUCCESS",
      actorId: user.id,
      actorRole: user.role,
      targetType: "admission",
      targetId: id,
      detail: status,
    });
  } catch {
    redirect(buildAdminRedirect("error=admission-status-failed", view));
  }

  revalidatePath("/admin");
  redirect(buildAdminRedirect("success=admission-status-updated", view));
}

export async function createLessonAction(formData: FormData) {
  await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const courseId = cleanValue(formData.get("courseId"));
  const title = cleanValue(formData.get("title"));
  const content = cleanValue(formData.get("content"));
  const order = Number(formData.get("order") || 0);
  const duration = Number(formData.get("duration") || 0);

  if (!courseId || !title) {
    redirect(buildAdminRedirect("error=lesson-create-failed", view));
  }

  try {
    await prisma.lesson.create({
      data: {
        courseId,
        title,
        slug: normalizeSlug(cleanValue(formData.get("slug")) || title),
        content: content || null,
        order: Number.isFinite(order) ? order : 0,
        duration: Number.isFinite(duration) && duration > 0 ? duration : null,
        isPreview: formData.get("isPreview") === "on",
      },
    });
  } catch {
    redirect(buildAdminRedirect("error=lesson-create-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/courses");
  redirect(buildAdminRedirect("success=lesson-created", view));
}

export async function createAssignmentAction(formData: FormData) {
  const user = await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const courseId = cleanValue(formData.get("courseId"));
  const title = cleanValue(formData.get("title"));
  const description = cleanValue(formData.get("description"));
  const dueDateValue = cleanValue(formData.get("dueDate"));

  if (!courseId || !title) {
    redirect(buildAdminRedirect("error=assignment-create-failed", view));
  }

  try {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { teacherId: true },
    });

    await prisma.assignment.create({
      data: {
        courseId,
        title,
        description: description || null,
        teacherId: course?.teacherId || user.id,
        dueDate: dueDateValue ? new Date(dueDateValue) : null,
      },
    });
  } catch {
    redirect(buildAdminRedirect("error=assignment-create-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");
  redirect(buildAdminRedirect("success=assignment-created", view));
}

export async function createEnrollmentAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const studentEmail = cleanValue(formData.get("studentEmail")).toLowerCase();
  const courseId = cleanValue(formData.get("courseId"));
  const status = cleanValue(formData.get("status")) as
    | "PENDING"
    | "ACTIVE"
    | "COMPLETED"
    | "CANCELLED";

  if (!studentEmail || !courseId || !status) {
    redirect(buildAdminRedirect("error=enrollment-create-failed", view));
  }

  try {
    const student = await prisma.user.findUnique({
      where: { email: studentEmail },
      select: { id: true },
    });

    if (!student) {
      throw new Error("Student not found.");
    }

    await prisma.enrollment.upsert({
      where: {
        studentId_courseId: {
          studentId: student.id,
          courseId,
        },
      },
      update: { status },
      create: {
        studentId: student.id,
        courseId,
        status,
      },
    });
    logSecurityEvent({
      action: "admin.enrollment_upsert",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "course",
      targetId: courseId,
      detail: status,
    });
  } catch {
    redirect(buildAdminRedirect("error=enrollment-create-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  redirect(buildAdminRedirect("success=enrollment-created", view));
}

export async function createPaymentAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const userEmail = cleanValue(formData.get("userEmail")).toLowerCase();
  const courseId = cleanValue(formData.get("courseId"));
  const amount = Number(formData.get("amount") || 0);
  const referenceId = cleanValue(formData.get("referenceId"));
  const status = cleanValue(formData.get("status")) as "PENDING" | "PAID" | "FAILED" | "REFUNDED";

  if (!userEmail || !referenceId || !Number.isFinite(amount) || amount <= 0) {
    redirect(buildAdminRedirect("error=payment-create-failed", view));
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: userEmail },
      select: { id: true },
    });

    if (!user) {
      throw new Error("User not found.");
    }

    await prisma.payment.upsert({
      where: { referenceId },
      update: {
        userId: user.id,
        courseId: courseId || null,
        amount,
        currency: cleanValue(formData.get("currency")) || "USD",
        provider: cleanValue(formData.get("provider")) || null,
        status,
        paidAt: status === "PAID" ? new Date() : null,
      },
      create: {
        userId: user.id,
        courseId: courseId || null,
        amount,
        currency: cleanValue(formData.get("currency")) || "USD",
        provider: cleanValue(formData.get("provider")) || null,
        referenceId,
        status,
        paidAt: status === "PAID" ? new Date() : null,
      },
    });
    logSecurityEvent({
      action: "admin.payment_upsert",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "payment",
      targetId: referenceId,
      detail: status,
    });
  } catch {
    redirect(buildAdminRedirect("error=payment-create-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  redirect(buildAdminRedirect("success=payment-created", view));
}

export async function createLiveClassAction(formData: FormData) {
  await requireFullAdminAccess();
  const requestedView = cleanValue(formData.get("view"));
  const view = requestedView === "operations" ? "operations" : "live-classes";
  const title = cleanValue(formData.get("title"));
  const courseId = cleanValue(formData.get("courseId"));
  const lessonId = cleanValue(formData.get("lessonId"));
  const teacherId = cleanValue(formData.get("teacherId"));
  const startsAtValue = cleanValue(formData.get("startsAt"));
  const timezoneOffsetMinutes = parseTimezoneOffsetMinutes(
    formData.get("timezoneOffsetMinutes")
  );
  const startsAt = parseLiveClassDateInput(startsAtValue, timezoneOffsetMinutes);
  const durationMinutes = normalizeLiveClassDuration(formData.get("durationMinutes"));
  const status = normalizeLiveClassStatus(formData.get("status"), "SCHEDULED");

  if (!title || !courseId || !teacherId || !startsAt || durationMinutes === null || !status) {
    redirect(buildAdminRedirect("error=live-class-create-failed", view));
  }

  let createdSessionId = "";

  try {
    const [course, teacher] = await Promise.all([
      prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }),
      prisma.user.findFirst({
        where: {
          id: teacherId,
          role: { in: ["TEACHER", "ADMIN", "SUPER_ADMIN", "EDITOR"] },
        },
        select: { id: true },
      }),
    ]);

    if (!course || !teacher) {
      redirect(buildAdminRedirect("error=live-class-create-failed", view));
    }

    if (lessonId) {
      const lesson = await prisma.lesson.findFirst({
        where: { id: lessonId, courseId },
        select: { id: true },
      });
      if (!lesson) {
        redirect(buildAdminRedirect("error=live-class-create-failed", view));
      }
    }

    const candidateEnd = new Date(startsAt.getTime() + durationMinutes * 60_000);
    const existingTeacherSessions = await prisma.liveClassSession.findMany({
      where: {
        teacherId,
        status: { in: ["SCHEDULED", "LIVE"] },
        startsAt: {
          gte: new Date(startsAt.getTime() - 6 * 60 * 60_000),
          lt: candidateEnd,
        },
      },
      select: { id: true, startsAt: true, durationMinutes: true },
    });

    const hasConflict = existingTeacherSessions.some((item) => {
      const itemStart = item.startsAt.getTime();
      const itemEnd = itemStart + (item.durationMinutes || 60) * 60_000;
      return startsAt.getTime() < itemEnd && candidateEnd.getTime() > itemStart;
    });

    if (hasConflict) {
      redirect(buildAdminRedirect("error=live-class-conflict", view));
    }

    const created = await createLiveClassSession({
      title,
      courseId,
      lessonId,
      teacherId,
      startsAt,
      durationMinutes,
      joinNote: cleanValue(formData.get("joinNote")),
      status,
    });
    createdSessionId = created.id;
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) {
      throw error;
    }
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "admin-live-class",
        event: "create_failed",
        message: error instanceof Error ? error.message : "unknown_error",
      })
    );
    redirect(buildAdminRedirect("error=live-class-create-failed", view));
  }

  if (createdSessionId) {
    await scheduleLiveClassNotifications(createdSessionId).catch(() => null);
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  revalidatePath("/teacher");
  redirect(buildAdminRedirect("success=live-class-created", view));
}

export async function updateLiveClassAction(formData: FormData) {
  await requireFullAdminAccess();
  const requestedView = cleanValue(formData.get("view"));
  const view = requestedView === "operations" ? "operations" : "live-classes";
  const sessionId = cleanValue(formData.get("sessionId"));
  const status = normalizeLiveClassStatus(formData.get("status"));
  const rawStatus = cleanValue(formData.get("status"));
  const recordingUrl = cleanValue(formData.get("recordingUrl"));
  const title = cleanValue(formData.get("title"));
  const joinNote = formData.get("joinNote");
  const startsAtRaw = cleanValue(formData.get("startsAt"));
  const timezoneOffsetMinutes = parseTimezoneOffsetMinutes(
    formData.get("timezoneOffsetMinutes")
  );
  const parsedStartsAt = startsAtRaw
    ? parseLiveClassDateInput(startsAtRaw, timezoneOffsetMinutes)
    : null;
  const rawDuration = formData.get("durationMinutes");
  const durationMinutes =
    rawDuration !== null && rawDuration !== ""
      ? normalizeLiveClassDuration(rawDuration)
      : null;

  if (
    !sessionId ||
    (rawStatus && !status) ||
    (startsAtRaw && !parsedStartsAt) ||
    (rawDuration !== null && rawDuration !== "" && durationMinutes === null) ||
    (!status && !recordingUrl && !title && !parsedStartsAt && durationMinutes === null && joinNote === null) ||
    (recordingUrl && !isSafeUrl(recordingUrl))
  ) {
    redirect(buildAdminRedirect("error=live-class-update-failed", view));
  }

  let shouldReschedule = false;
  let shouldCancel = false;

  try {
    const existing = await prisma.liveClassSession.findUnique({
      where: { id: sessionId },
      select: { id: true, startsAt: true, status: true },
    });

    if (!existing) {
      redirect(buildAdminRedirect("error=live-class-update-failed", view));
    }

    if (title || parsedStartsAt || durationMinutes !== null || joinNote !== null) {
      await prisma.liveClassSession.update({
        where: { id: sessionId },
        data: {
          title: title || undefined,
          startsAt: parsedStartsAt || undefined,
          durationMinutes: durationMinutes ?? undefined,
          joinNote:
            typeof joinNote === "string" ? cleanValue(joinNote) || null : undefined,
        },
      });
    }

    if (status || recordingUrl) {
      await updateLiveClassSession({
        sessionId,
        status: status || undefined,
        recordingUrl: recordingUrl || undefined,
        endedAt: status === "COMPLETED" ? new Date() : undefined,
      });
    }

    const nextStatus = status || existing.status;
    if (nextStatus === "CANCELLED" || nextStatus === "COMPLETED") {
      shouldCancel = existing.status !== nextStatus || Boolean(parsedStartsAt);
    } else if (
      parsedStartsAt &&
      parsedStartsAt.getTime() !== existing.startsAt.getTime()
    ) {
      shouldReschedule = true;
    }
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) {
      throw error;
    }
    redirect(buildAdminRedirect("error=live-class-update-failed", view));
  }

  if (shouldCancel) {
    await cancelLiveClassNotifications(sessionId, {
      notifyCancelled: status === "CANCELLED",
    }).catch(() => null);
  } else if (shouldReschedule) {
    await scheduleLiveClassNotifications(sessionId).catch(() => null);
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  revalidatePath("/teacher");
  redirect(buildAdminRedirect("success=live-class-updated", view));
}

export async function createMediaRecordAction(formData: FormData) {
  const user = await requireAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const uploadedFile = await resolveAdminUpload(
    formData.get("mediaFile"),
    "media",
    "media-create-failed",
    view
  );
  const url = uploadedFile?.url || cleanValue(formData.get("url"));
  const filename = uploadedFile?.filename || cleanValue(formData.get("filename"));

  if (!url || !filename || !isSafeUrl(url)) {
    redirect(buildAdminRedirect("error=media-create-failed", view));
  }

  try {
    await prisma.mediaFile.create({
      data: {
        url,
        filename,
        mimeType: uploadedFile?.mimeType || cleanValue(formData.get("mimeType")) || null,
        size: uploadedFile?.size || Number(formData.get("size") || 0) || null,
        userId: user.id,
      },
    });
  } catch {
    redirect(buildAdminRedirect("error=media-create-failed", view));
  }

  revalidatePath("/admin");
  redirect(buildAdminRedirect("success=media-created", view));
}

export type DailySlideActionResult = {
  ok: boolean;
  kind: "success" | "error" | "info";
  message: string;
  slides?: import("@/services/slider/daily-slider.service").DailyGuidanceSlide[];
};

export async function saveDailySlideAction(formData: FormData): Promise<DailySlideActionResult> {
  const user = await requireFullAdminAccess();
  const id = cleanValue(formData.get("id")) || undefined;
  const rawCategory = cleanValue(formData.get("category"));
  const category = (["hadith", "fiqh", "arabic", "reminder"].includes(rawCategory)
    ? rawCategory
    : "reminder") as DailySlideCategory;
  const titleEn = cleanValue(formData.get("titleEn"));
  const titleUr = cleanValue(formData.get("titleUr"));
  const titleAr = cleanValue(formData.get("titleAr"));
  const descriptionEn = cleanValue(formData.get("descriptionEn"));
  const descriptionUr = cleanValue(formData.get("descriptionUr"));
  const descriptionAr = cleanValue(formData.get("descriptionAr"));
  const rawReadMoreUrl = cleanValue(formData.get("readMoreUrl")) || "/courses";
  const rawImageUrl = cleanValue(formData.get("imageUrl"));
  const order = Number(formData.get("order") || 99);
  const active = formData.get("active") === "on";
  const startsAt = cleanValue(formData.get("startsAt")) || undefined;
  const endsAt = cleanValue(formData.get("endsAt")) || undefined;

  if (!requireAtLeastOne(titleEn, titleUr, titleAr) || !isSafeUrl(rawReadMoreUrl)) {
    return {
      ok: false,
      kind: "error",
      message: "Please enter a valid title and safe Read More URL.",
    };
  }

  let uploadedImageUrl: string | undefined;
  const slideImageFile = formData.get("slideImageFile");
  if (slideImageFile instanceof File && slideImageFile.size > 0) {
    try {
      const uploaded = await saveUploadedFile(slideImageFile, "slider");
      uploadedImageUrl = uploaded?.url;
    } catch {
      return {
        ok: false,
        kind: "error",
        message: "Unable to upload slide image. Please try again.",
      };
    }
  }

  const imageUrl = uploadedImageUrl || rawImageUrl || "/images/hero.webp";
  if (!isSafeUrl(imageUrl)) {
    return {
      ok: false,
      kind: "error",
      message: "Please provide a valid image URL.",
    };
  }

  try {
    const saved = await upsertDailyGuidanceSlide({
      id,
      category,
      title: { en: titleEn, ur: titleUr, ar: titleAr },
      description: { en: descriptionEn, ur: descriptionUr, ar: descriptionAr },
      imageUrl,
      readMoreUrl: rawReadMoreUrl,
      order: Number.isFinite(order) ? order : 99,
      active,
      startsAt,
      endsAt,
    });

    logSecurityEvent({
      action: "admin.slider_upsert",
      outcome: "SUCCESS",
      actorId: user.id,
      actorRole: user.role,
      targetType: "slider",
      targetId: saved.slide.id,
    });

    revalidatePath("/");
    revalidatePath("/admin");

    return {
      ok: true,
      kind: id ? "info" : "success",
      message: id ? "Slide updated successfully." : "Slide saved successfully.",
      slides: saved.slides,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to save slide. Please try again.",
    };
  }
}

export async function deleteDailySlideAction(formData: FormData): Promise<DailySlideActionResult> {
  const user = await requireFullAdminAccess();
  const id = cleanValue(formData.get("id"));
  if (!id) {
    return {
      ok: false,
      kind: "error",
      message: "Unable to delete slide. Please try again.",
    };
  }

  try {
    const result = await deleteDailyGuidanceSlide(id);
    logSecurityEvent({
      action: "admin.slider_delete",
      outcome: "SUCCESS",
      actorId: user.id,
      actorRole: user.role,
      targetType: "slider",
      targetId: id,
    });

    revalidatePath("/");
    revalidatePath("/admin");

    return {
      ok: true,
      kind: "success",
      message: "Slide deleted successfully.",
      slides: result.slides,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to delete slide. Please try again.",
    };
  }
}

export async function toggleDailySlideAction(formData: FormData): Promise<DailySlideActionResult> {
  await requireFullAdminAccess();
  const id = cleanValue(formData.get("id"));
  const active = cleanValue(formData.get("active")) === "true";

  if (!id) {
    return {
      ok: false,
      kind: "error",
      message: "Unable to update slide. Please try again.",
    };
  }

  try {
    const slides = await toggleDailyGuidanceSlide(id, active);
    revalidatePath("/");
    revalidatePath("/admin");
    return {
      ok: true,
      kind: "info",
      message: "Slide updated successfully.",
      slides,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to update slide. Please try again.",
    };
  }
}

export async function reorderDailySlideAction(formData: FormData): Promise<DailySlideActionResult> {
  await requireFullAdminAccess();
  const id = cleanValue(formData.get("id"));
  const direction = cleanValue(formData.get("direction")) === "up" ? "up" : "down";

  if (!id) {
    return {
      ok: false,
      kind: "error",
      message: "Unable to update slide. Please try again.",
    };
  }

  try {
    const slides = await reorderDailyGuidanceSlide(id, direction);
    revalidatePath("/");
    revalidatePath("/admin");
    return {
      ok: true,
      kind: "info",
      message: "Slide updated successfully.",
      slides,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to update slide. Please try again.",
    };
  }
}

export async function updateTeacherApprovalAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const userId = cleanValue(formData.get("userId"));
  const decision = cleanValue(formData.get("approvalStatus")).toUpperCase();
  const view = cleanValue(formData.get("view")) || "teachers";

  if (!userId || (decision !== "APPROVED" && decision !== "REJECTED")) {
    redirect(buildAdminRedirect("error=teacher-approval-failed", view));
  }

  try {
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        teacherProfile: {
          select: {
            localeContent: true,
          },
        },
      },
    });

    if (!targetUser || targetUser.role !== "TEACHER") {
      redirect(buildAdminRedirect("error=teacher-approval-failed", view));
    }

    const existingLocaleContent =
      targetUser.teacherProfile?.localeContent &&
      typeof targetUser.teacherProfile.localeContent === "object" &&
      !Array.isArray(targetUser.teacherProfile.localeContent)
        ? (targetUser.teacherProfile.localeContent as Record<string, unknown>)
        : {};

    const nextLocaleContent = {
      ...existingLocaleContent,
      approvalStatus: decision,
      reviewedAt: new Date().toISOString(),
      reviewedById: actor.id,
    };

    await prisma.teacherProfile.upsert({
      where: { userId: targetUser.id },
      update: {
        localeContent: nextLocaleContent,
      },
      create: {
        userId: targetUser.id,
        localeContent: nextLocaleContent,
      },
    });

    await prisma.notification
      .create({
        data: {
          userId: targetUser.id,
          title:
            decision === "APPROVED"
              ? "Teacher application approved"
              : "Teacher application update",
          message:
            decision === "APPROVED"
              ? "Your teacher account has been approved by the academy administration. You now have access to the Teacher Portal."
              : "Your teacher application was not approved. Please contact the academy administration for details.",
          type: "GENERAL",
        },
      })
      .catch(() => null);

    logSecurityEvent({
      action: "admin.teacher_approval",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "user",
      targetId: targetUser.id,
      detail: decision,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("NEXT_REDIRECT")) {
      throw error;
    }
    redirect(buildAdminRedirect("error=teacher-approval-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/teachers");
  revalidatePath("/teacher");
  redirect(buildAdminRedirect("success=teacher-approval-updated", view));
}

export async function deleteUserAccountAction(formData: FormData): Promise<{
  ok: boolean;
  message: string;
}> {
  const actor = await requireFullAdminAccess();
  const userId = cleanValue(formData.get("userId"));

  if (!userId) {
    return { ok: false, message: "Invalid account selected." };
  }

  if (userId === actor.id) {
    return { ok: false, message: "You cannot remove your own account." };
  }

  try {
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!targetUser) {
      return { ok: false, message: "Account not found." };
    }

    if (!["STUDENT", "PARENT", "TEACHER"].includes(targetUser.role)) {
      return {
        ok: false,
        message: "Only student, parent, and teacher accounts can be removed here.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.blog.updateMany({
        where: { authorId: targetUser.id },
        data: { authorId: null },
      });

      await tx.user.delete({
        where: { id: targetUser.id },
      });
    });

    logSecurityEvent({
      action: "admin.user_delete",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "user",
      targetId: targetUser.id,
      detail: targetUser.role,
    });

    revalidatePath("/admin");
    revalidatePath("/teachers");
    revalidatePath("/courses");

    return {
      ok: true,
      message: "Account dropped out and removed successfully.",
    };
  } catch {
    return {
      ok: false,
      message: "Unable to remove account. Please try again.",
    };
  }
}

export type DailyReminderActionResult = {
  ok: boolean;
  kind: "success" | "error" | "info";
  message: string;
  reminders?: DailyReminderRecord[];
};

export async function saveDailyReminderAction(
  formData: FormData
): Promise<DailyReminderActionResult> {
  const actor = await requireFullAdminAccess();
  const id = cleanValue(formData.get("id")) || undefined;
  const rawCat = cleanValue(formData.get("category")).toUpperCase();
  const category = (["QURAN", "HADITH", "FIQH", "NASEEHAH", "QUOTE"].includes(rawCat)
    ? rawCat
    : "HADITH") as DailyReminderCategory;
  const rawStatus = cleanValue(formData.get("status")).toUpperCase();
  const status = (rawStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT") as
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";

  const title = cleanValue(formData.get("title"));
  if (!title) {
    return { ok: false, kind: "error", message: "Reminder title is required." };
  }

  try {
    const saved = await upsertAdminReminder({
      id,
      category,
      title,
      shortDescription: cleanValue(formData.get("shortDescription")),
      arabicText: cleanValue(formData.get("arabicText")),
      englishTranslation: cleanValue(formData.get("englishTranslation")),
      urduTranslation: cleanValue(formData.get("urduTranslation")),
      sourceReference: cleanValue(formData.get("sourceReference")),
      authenticityGrade: cleanValue(formData.get("authenticityGrade")),
      publishedDate: cleanValue(formData.get("publishedDate")),
      status,
      localeContent: {
        title: {
          en: title,
          ur: cleanValue(formData.get("titleUr")) || undefined,
          ar: cleanValue(formData.get("titleAr")) || undefined,
        },
        shortDescription: {
          en: cleanValue(formData.get("shortDescription")) || undefined,
          ur: cleanValue(formData.get("shortDescriptionUr")) || undefined,
          ar: cleanValue(formData.get("shortDescriptionAr")) || undefined,
        },
      },
      createdById: actor.id,
    });

    logSecurityEvent({
      action: "admin.reminder_upsert",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "reminder",
      targetId: saved.id,
    });

    revalidatePath("/");
    revalidatePath("/daily-reminders");
    revalidatePath(`/daily-reminders/${saved.slug}`);
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");

    const reminders = await getAdminReminders();
    return {
      ok: true,
      kind: id ? "info" : "success",
      message: id ? "Reminder updated successfully." : "Reminder saved successfully.",
      reminders,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to save reminder. Please try again.",
    };
  }
}

export async function toggleDailyReminderStatusAction(
  formData: FormData
): Promise<DailyReminderActionResult> {
  const actor = await requireFullAdminAccess();
  const id = cleanValue(formData.get("id"));
  const rawStatus = cleanValue(formData.get("status")).toUpperCase();
  const status = (rawStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT") as
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid reminder selected." };
  }

  try {
    const updated = await toggleAdminReminderStatus(id, status);
    logSecurityEvent({
      action: "admin.reminder_status",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "reminder",
      targetId: id,
      detail: status,
    });

    revalidatePath("/");
    revalidatePath("/daily-reminders");
    revalidatePath(`/daily-reminders/${updated.slug}`);
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");

    const reminders = await getAdminReminders();
    return {
      ok: true,
      kind: "info",
      message: status === "PUBLISHED" ? "Reminder published." : "Reminder moved to draft.",
      reminders,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to update reminder status.",
    };
  }
}

export async function deleteDailyReminderAction(
  formData: FormData
): Promise<DailyReminderActionResult> {
  const actor = await requireFullAdminAccess();
  const id = cleanValue(formData.get("id"));

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid reminder selected." };
  }

  try {
    await deleteAdminReminder(id);
    logSecurityEvent({
      action: "admin.reminder_delete",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "reminder",
      targetId: id,
    });

    revalidatePath("/");
    revalidatePath("/daily-reminders");
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");

    const reminders = await getAdminReminders();
    return {
      ok: true,
      kind: "success",
      message: "Reminder deleted successfully.",
      reminders,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to delete reminder. Please try again.",
    };
  }
}

export type AdminBookEditionRecord = {
  id: string;
  language: "ur" | "en" | "ar";
  title: string;
  subtitle: string | null;
  description: string | null;
  pdfUrl: string | null;
  coverUrl: string | null;
  translator: string | null;
  editionInfo: string | null;
  publishedYear: string | null;
  pages: number | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
};

export type AdminBookRecord = {
  id: string;
  title: string;
  slug: string;
  author: string | null;
  language: string | null;
  category: string;
  format: string;
  pages: number;
  summary: string;
  featuredNote: string | null;
  fileUrl: string | null;
  coverUrl: string | null;
  localeContent: {
    title?: Partial<Record<"en" | "ur" | "ar", string>>;
    summary?: Partial<Record<"en" | "ur" | "ar", string>>;
    featuredNote?: Partial<Record<"en" | "ur" | "ar", string>>;
  } | null;
  editions?: AdminBookEditionRecord[];
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  updatedAt: string;
};

export type BookActionResult = {
  ok: boolean;
  kind: "success" | "error" | "info";
  message: string;
  books?: AdminBookRecord[];
};

function serializeAdminBooks(
  rows: Awaited<ReturnType<typeof getAdminBooks>>
): AdminBookRecord[] {
  return rows.map((book) => ({
    id: book.id,
    title: book.title,
    slug: book.slug,
    author: book.author ?? null,
    language: book.language ?? null,
    category: book.category,
    format: book.format,
    pages: book.pages,
    summary: book.summary,
    featuredNote: book.featuredNote ?? null,
    fileUrl: book.fileUrl ?? null,
    coverUrl: book.coverUrl ?? null,
    localeContent:
      book.localeContent && typeof book.localeContent === "object" && !Array.isArray(book.localeContent)
        ? (book.localeContent as AdminBookRecord["localeContent"])
        : null,
    editions:
      "editions" in book && Array.isArray(book.editions)
        ? (book.editions as unknown as AdminBookEditionRecord[])
        : [],
    status: book.status,
    updatedAt: book.updatedAt.toISOString(),
  }));
}

export async function saveBookAction(formData: FormData): Promise<BookActionResult> {
  const actor = await requireAdminAccess();
  const id = cleanValue(formData.get("id"));
  const bookFile = formData.get("bookFile");
  const coverFile = formData.get("coverFile");
  const detectedTitle = titleFromFile(bookFile);
  const titleParts = readLocaleInputs(formData, "title");
  const storageTitle =
    pickStorageText(titleParts.en, titleParts.ur, titleParts.ar) || detectedTitle;

  if (!requireAtLeastOne(titleParts.en, titleParts.ur, titleParts.ar, storageTitle)) {
    return {
      ok: false,
      kind: "error",
      message: "Please provide a book title (English, Urdu, or Arabic).",
    };
  }

  const summaryParts = readLocaleInputs(formData, "summary");
  const featuredNoteParts = readLocaleInputs(formData, "featuredNote");
  const fallbackSummary = storageTitle ? `Study resource for ${storageTitle}.` : "";
  const rawStatus = cleanValue(formData.get("status")).toUpperCase();
  const status = (rawStatus === "PUBLISHED" || rawStatus === "ARCHIVED" ? rawStatus : "DRAFT") as
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";

  try {
    const uploadedFile = await saveUploadedFile(bookFile, "books/files");
    const uploadedCover = await saveUploadedFile(coverFile, "books/covers");
    const fileUrl = uploadedFile?.url || cleanValue(formData.get("fileUrl"));
    const coverUrl = uploadedCover?.url || cleanValue(formData.get("coverUrl"));

    if ((fileUrl && !isSafeUrl(fileUrl)) || (coverUrl && !isSafeUrl(coverUrl))) {
      return {
        ok: false,
        kind: "error",
        message: "Please enter valid http(s) or local upload URLs for book and cover files.",
      };
    }

    const rawCategory = cleanValue(formData.get("category"));
    const categoryCheck = validateBookCategoryInput(rawCategory || "Quran");
    if (!categoryCheck.ok) {
      return {
        ok: false,
        kind: "error",
        message: categoryCheck.message,
      };
    }

    const summaryText =
      pickStorageText(summaryParts.en, summaryParts.ur, summaryParts.ar) || fallbackSummary;
    const featuredNoteText = pickStorageText(
      featuredNoteParts.en,
      featuredNoteParts.ur,
      featuredNoteParts.ar
    );

    const payload = {
      title: storageTitle,
      slug: cleanValue(formData.get("slug")),
      author: cleanValue(formData.get("author")),
      language: cleanValue(formData.get("language")),
      category: categoryCheck.value,
      format: cleanValue(formData.get("format")) || "PDF Guide",
      pages: Math.max(1, Number(formData.get("pages") || 1)),
      summary: summaryText,
      featuredNote: featuredNoteText,
      fileUrl,
      coverUrl,
      localeContent: {
        title: buildLocaleField(titleParts.en || storageTitle, titleParts.ur, titleParts.ar),
        summary: buildLocaleField(summaryParts.en || fallbackSummary, summaryParts.ur, summaryParts.ar),
        featuredNote: buildLocaleField(
          featuredNoteParts.en,
          featuredNoteParts.ur,
          featuredNoteParts.ar
        ),
      },
      status,
    };

    const saved = id
      ? await updateAdminBook({ id, ...payload })
      : await createAdminBook(payload);

    const editionLangs: BookEditionLang[] = ["ur", "en", "ar"];
    const editionsToSync: BookEditionUpsertInput[] = [];
    for (const lang of editionLangs) {
      const edPdfUpload = await saveUploadedFile(
        formData.get(`editionPdf_${lang}`),
        `books/files/${lang}`
      );
      const edCoverUpload = await saveUploadedFile(
        formData.get(`editionCover_${lang}`),
        `books/covers/${lang}`
      );
      const edPdfUrl = edPdfUpload?.url || cleanValue(formData.get(`editionPdfUrl_${lang}`));
      const edCoverUrl =
        edCoverUpload?.url || cleanValue(formData.get(`editionCoverUrl_${lang}`));
      const edTitle =
        cleanValue(formData.get(`editionTitle_${lang}`)) || titleParts[lang] || "";
      const edDesc =
        cleanValue(formData.get(`editionDescription_${lang}`)) || summaryParts[lang] || "";
      const edTranslator = cleanValue(formData.get(`editionTranslator_${lang}`));
      const edRawStatus = cleanValue(formData.get(`editionStatus_${lang}`)).toUpperCase();
      const edStatus =
        edRawStatus === "PUBLISHED" || edRawStatus === "ARCHIVED" || edRawStatus === "DRAFT"
          ? (edRawStatus as "DRAFT" | "PUBLISHED" | "ARCHIVED")
          : edPdfUrl
            ? status
            : "DRAFT";

      if (
        (edPdfUrl && !isSafeUrl(edPdfUrl)) ||
        (edCoverUrl && !isSafeUrl(edCoverUrl))
      ) {
        return {
          ok: false,
          kind: "error",
          message: `Invalid ${lang.toUpperCase()} edition file or cover URL.`,
        };
      }

      if (edTitle || edPdfUrl || edCoverUrl || edTranslator) {
        editionsToSync.push({
          language: lang,
          title: edTitle || storageTitle,
          description: edDesc || summaryText,
          pdfUrl: edPdfUrl || null,
          coverUrl: edCoverUrl || null,
          translator: edTranslator || null,
          pages: payload.pages,
          status: edStatus,
        });
      }
    }

    if (editionsToSync.length > 0) {
      await syncBookEditions(saved.id, editionsToSync);
    }

    logSecurityEvent({
      action: id ? "admin.book_update" : "admin.book_create",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "book",
      targetId: saved.id,
    });

    revalidatePath("/");
    revalidatePath("/books");
    revalidatePath(`/books/${saved.slug}`);
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");
    updateTag("public-books");
    updateTag("public-search-catalog");

    const books = serializeAdminBooks(await getAdminBooks());
    return {
      ok: true,
      kind: id ? "info" : "success",
      message: id ? "Book updated successfully." : "Book added successfully.",
      books,
    };
  } catch (error) {
    console.error("Book save failed", error);
    if (isUploadStorageError(error)) {
      return {
        ok: false,
        kind: "error",
        message: "Upload storage is unavailable in this environment. Please provide a valid URL or configure Vercel Blob.",
      };
    }
    return {
      ok: false,
      kind: "error",
      message: error instanceof Error ? error.message : "Unable to save book. Please try again.",
    };
  }
}

export async function toggleBookStatusAction(formData: FormData): Promise<BookActionResult> {
  const actor = await requireAdminAccess();
  const id = cleanValue(formData.get("id"));
  const rawStatus = cleanValue(formData.get("status")).toUpperCase();
  const nextStatus = (rawStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT") as
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid book selected." };
  }

  try {
    const existing = await prisma.libraryBook.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      return { ok: false, kind: "error", message: "Book not found." };
    }

    await prisma.libraryBook.update({
      where: { id },
      data: { status: nextStatus },
    });

    logSecurityEvent({
      action: "admin.book_status",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "book",
      targetId: id,
      detail: nextStatus,
    });

    revalidatePath("/");
    revalidatePath("/books");
    revalidatePath(`/books/${existing.slug}`);
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");
    updateTag("public-books");
    updateTag("public-search-catalog");

    const books = serializeAdminBooks(await getAdminBooks());
    return {
      ok: true,
      kind: "info",
      message: nextStatus === "PUBLISHED" ? "Book published." : "Book moved to draft.",
      books,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to update book status.",
    };
  }
}

export async function deleteBookWorkspaceAction(formData: FormData): Promise<BookActionResult> {
  const actor = await requireAdminAccess();
  const id = cleanValue(formData.get("id"));

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid book selected." };
  }

  try {
    await deleteAdminBook(id);
    logSecurityEvent({
      action: "admin.book_delete",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "book",
      targetId: id,
    });

    revalidatePath("/");
    revalidatePath("/books");
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");
    updateTag("public-books");
    updateTag("public-search-catalog");

    const books = serializeAdminBooks(await getAdminBooks());
    return {
      ok: true,
      kind: "success",
      message: "Book deleted successfully.",
      books,
    };
  } catch {
    return {
      ok: false,
      kind: "error",
      message: "Unable to delete book. Please try again.",
    };
  }
}

export type AdminCourseLocaleContent = {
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

export type AdminCourseRecord = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  content: string | null;
  level: string | null;
  duration: string | null;
  price: number;
  featured: boolean;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  teacherName: string | null;
  lessonsCount: number;
  enrollmentsCount: number;
  localeContent: AdminCourseLocaleContent | null;
  updatedAt: string;
};

export type CourseActionResult = {
  ok: boolean;
  kind: "success" | "info" | "error";
  message: string;
  courses?: AdminCourseRecord[];
};

function serializeAdminCourses(
  rows: Awaited<ReturnType<typeof getAdminCourses>>
): AdminCourseRecord[] {
  return rows.map((course) => {
    const lc =
      course.localeContent &&
      typeof course.localeContent === "object" &&
      !Array.isArray(course.localeContent)
        ? (course.localeContent as AdminCourseLocaleContent)
        : null;
    return {
      id: course.id,
      title: course.title,
      slug: course.slug,
      description: course.description,
      content: course.content,
      level: course.level,
      duration: course.duration,
      price: Number(course.price || 0),
      featured: course.featured,
      status: course.status,
      teacherName: course.teacher?.name || null,
      lessonsCount: course.lessons.length,
      enrollmentsCount: course.enrollments.length,
      localeContent: lc,
      updatedAt: course.updatedAt.toISOString(),
    };
  });
}

export async function saveCourseWorkspaceAction(
  formData: FormData
): Promise<CourseActionResult> {
  const actor = await requireAdminAccess();
  const id = cleanValue(formData.get("id"));
  const titleParts = readLocaleInputs(formData, "title");
  const descriptionParts = readLocaleInputs(formData, "description");
  const contentParts = readLocaleInputs(formData, "content");
  const whatsappParts = readLocaleInputs(formData, "whatsappMessage");

  if (!requireAtLeastOne(titleParts.en, titleParts.ur, titleParts.ar)) {
    return {
      ok: false,
      kind: "error",
      message: "Please provide a course title (English, Urdu, or Arabic).",
    };
  }

  if (!requireAtLeastOne(descriptionParts.en, descriptionParts.ur, descriptionParts.ar)) {
    return {
      ok: false,
      kind: "error",
      message: "Please provide a course description.",
    };
  }

  const modulesCheck = validateCurriculumModulesInput(formData.get("curriculumModulesJson"));
  if (!modulesCheck.ok) {
    return { ok: false, kind: "error", message: modulesCheck.message };
  }

  const outcomesCheck = validateCourseStringListInput(
    formData.get("outcomesJson"),
    "Learning outcomes"
  );
  if (!outcomesCheck.ok) {
    return { ok: false, kind: "error", message: outcomesCheck.message };
  }

  let rawStructuredInfo: unknown = {};
  const structuredJson = formData.get("structuredInfoJson");
  if (typeof structuredJson === "string" && structuredJson.trim()) {
    try {
      rawStructuredInfo = JSON.parse(structuredJson);
    } catch {
      return { ok: false, kind: "error", message: "Invalid structured course information." };
    }
  }
  const infoCheck = validateCourseStructuredInfo(rawStructuredInfo);
  if (!infoCheck.ok) {
    return { ok: false, kind: "error", message: infoCheck.message };
  }

  const rawCategory = cleanValue(formData.get("category"));
  const matchedCategory = COURSE_CATEGORY_OPTIONS.find(
    (item) => item.toLowerCase() === rawCategory.toLowerCase()
  );

  const rawStatus = cleanValue(formData.get("status")).toUpperCase();
  const status = (rawStatus === "PUBLISHED" || rawStatus === "ARCHIVED" ? rawStatus : "DRAFT") as
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";
  const featured = formData.get("featured") === "on" || formData.get("featured") === "true";
  const displayOrderRaw = cleanValue(formData.get("displayOrder"));
  const displayOrder = displayOrderRaw ? Number(displayOrderRaw) : undefined;
  const priceRaw = Number(formData.get("price") || 0);
  const price = Number.isFinite(priceRaw) && priceRaw >= 0 ? priceRaw : 0;

  try {
    const removeImage = formData.get("removeImage") === "true";
    let courseImage = removeImage ? "" : cleanValue(formData.get("existingImage"));
    const imageFile = formData.get("imageFile");
    const imageUrl = cleanValue(formData.get("imageUrl"));
    if (imageFile instanceof File && imageFile.size > 0) {
      const savedUpload = await saveUploadedFile(imageFile, "courses");
      if (savedUpload?.url) {
        courseImage = savedUpload.url;
      }
    } else if (imageUrl) {
      if (!isSafeUrl(imageUrl)) {
        return {
          ok: false,
          kind: "error",
          message: "Please enter a valid http(s) or local upload URL for course image.",
        };
      }
      courseImage = imageUrl;
    }

    let existingLocaleContent: AdminCourseLocaleContent = {};
    if (id) {
      const existing = await prisma.course.findUnique({
        where: { id },
        select: { localeContent: true },
      });
      if (
        existing?.localeContent &&
        typeof existing.localeContent === "object" &&
        !Array.isArray(existing.localeContent)
      ) {
        existingLocaleContent = existing.localeContent as AdminCourseLocaleContent;
      }
    }

    const fallbackContentFromModules = modulesCheck.modules.length
      ? modulesCheck.modules.flatMap((m) => [m.title, ...m.topics]).join("\n")
      : "";
    const contentEn = contentParts.en || fallbackContentFromModules;

    const mergedLocaleContent: AdminCourseLocaleContent = {
      ...existingLocaleContent,
      title: buildLocaleField(titleParts.en, titleParts.ur, titleParts.ar),
      description: buildLocaleField(descriptionParts.en, descriptionParts.ur, descriptionParts.ar),
      content: buildLocaleField(contentEn, contentParts.ur, contentParts.ar),
      image: removeImage
        ? undefined
        : courseImage || existingLocaleContent.image || undefined,
      order:
        typeof displayOrder === "number" && Number.isFinite(displayOrder)
          ? displayOrder
          : existingLocaleContent.order,
      category: matchedCategory || existingLocaleContent.category,
      whatsappMessage: buildLocaleField(whatsappParts.en, whatsappParts.ur, whatsappParts.ar),
      curriculumModules: modulesCheck.modules,
      outcomes: outcomesCheck.items,
      structuredInfo: infoCheck.info,
    };

    const payload = {
      title: pickStorageText(titleParts.en, titleParts.ur, titleParts.ar),
      slug: cleanValue(formData.get("slug")),
      description: pickStorageText(descriptionParts.en, descriptionParts.ur, descriptionParts.ar),
      content: pickStorageText(contentEn, contentParts.ur, contentParts.ar),
      localeContent: mergedLocaleContent,
      level: cleanValue(formData.get("level")) || "All Levels",
      duration:
        infoCheck.info.courseDuration || cleanValue(formData.get("duration")) || "Flexible schedule",
      status,
      featured,
      price,
    };

    const saved = id
      ? await updateAdminCourse({ id, ...payload })
      : await createAdminCourse(payload);

    logSecurityEvent({
      action: id ? "admin.course_update" : "admin.course_create",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "course",
      targetId: saved.id,
    });

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath(`/courses/${saved.slug}`);
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");
    updateTag("public-courses");
    updateTag("public-search-catalog");

    const courses = serializeAdminCourses(await getAdminCourses());
    return {
      ok: true,
      kind: id ? "info" : "success",
      message: id ? "Course updated successfully." : "Course created successfully.",
      courses,
    };
  } catch (error) {
    console.error("Course save failed", error);
    if (isUploadStorageError(error)) {
      return {
        ok: false,
        kind: "error",
        message: "Upload storage is unavailable in this environment. Please provide a valid URL or configure Vercel Blob.",
      };
    }
    return {
      ok: false,
      kind: "error",
      message: "Unable to save course. Please try again.",
    };
  }
}

export async function toggleCourseStatusWorkspaceAction(
  formData: FormData
): Promise<CourseActionResult> {
  const actor = await requireAdminAccess();
  const id = cleanValue(formData.get("id"));
  const rawStatus = cleanValue(formData.get("status")).toUpperCase();
  const nextStatus = (rawStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT") as
    | "DRAFT"
    | "PUBLISHED"
    | "ARCHIVED";

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid course selected." };
  }

  try {
    const existing = await prisma.course.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      return { ok: false, kind: "error", message: "Course not found." };
    }

    await prisma.course.update({
      where: { id },
      data: { status: nextStatus },
    });

    logSecurityEvent({
      action: "admin.course_status",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "course",
      targetId: id,
      detail: nextStatus,
    });

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath(`/courses/${existing.slug}`);
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");
    updateTag("public-courses");
    updateTag("public-search-catalog");

    const courses = serializeAdminCourses(await getAdminCourses());
    return {
      ok: true,
      kind: "info",
      message: nextStatus === "PUBLISHED" ? "Course published." : "Course moved to draft.",
      courses,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to update course status." };
  }
}

export async function toggleCourseFeaturedAction(
  formData: FormData
): Promise<CourseActionResult> {
  const actor = await requireAdminAccess();
  const id = cleanValue(formData.get("id"));
  const nextFeatured = formData.get("featured") === "true";

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid course selected." };
  }

  try {
    const existing = await prisma.course.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      return { ok: false, kind: "error", message: "Course not found." };
    }

    await prisma.course.update({
      where: { id },
      data: { featured: nextFeatured },
    });

    logSecurityEvent({
      action: "admin.course_featured",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "course",
      targetId: id,
      detail: String(nextFeatured),
    });

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath(`/courses/${existing.slug}`);
    revalidatePath("/admin");
    updateTag("public-courses");

    const courses = serializeAdminCourses(await getAdminCourses());
    return {
      ok: true,
      kind: "info",
      message: nextFeatured
        ? "Course marked as featured on homepage."
        : "Course removed from homepage featured section.",
      courses,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to update featured status." };
  }
}

export async function deleteCourseWorkspaceAction(
  formData: FormData
): Promise<CourseActionResult> {
  const actor = await requireFullAdminAccess();
  const id = cleanValue(formData.get("id"));

  if (!id) {
    return { ok: false, kind: "error", message: "Invalid course selected." };
  }

  try {
    await deleteAdminCourse(id);
    logSecurityEvent({
      action: "admin.course_delete",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "course",
      targetId: id,
    });

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/admin");
    revalidatePath("/sitemap.xml");
    updateTag("public-courses");
    updateTag("public-search-catalog");

    const courses = serializeAdminCourses(await getAdminCourses());
    return {
      ok: true,
      kind: "success",
      message: "Course deleted successfully.",
      courses,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to delete course." };
  }
}

export type HomepageCmsActionResult = {
  ok: boolean;
  kind: "success" | "info" | "error";
  message: string;
  config?: HomepageCmsConfig;
  hasDraft?: boolean;
  hasPrevious?: boolean;
};

export async function saveHomepageCmsDraftAction(
  configJson: string
): Promise<HomepageCmsActionResult> {
  const actor = await requireFullAdminAccess();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(configJson);
  } catch {
    return { ok: false, kind: "error", message: "Invalid homepage configuration payload." };
  }

  const check = validateHomepageCmsConfig(parsed);
  if (!check.ok) {
    return { ok: false, kind: "error", message: check.message };
  }

  try {
    await saveHomepageCmsDraft(check.config);
    logSecurityEvent({
      action: "admin.homepage_cms_draft",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "setting",
      targetId: "homepage_cms_draft",
    });
    revalidatePath("/admin");
    return {
      ok: true,
      kind: "info",
      message: "Homepage draft saved. Public site remains unchanged until published.",
      config: check.config,
      hasDraft: true,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to save homepage draft." };
  }
}

export async function publishHomepageCmsAction(
  configJson: string
): Promise<HomepageCmsActionResult> {
  const actor = await requireFullAdminAccess();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(configJson);
  } catch {
    return { ok: false, kind: "error", message: "Invalid homepage configuration payload." };
  }

  const check = validateHomepageCmsConfig(parsed);
  if (!check.ok) {
    return { ok: false, kind: "error", message: check.message };
  }

  try {
    await publishHomepageCms(check.config);
    logSecurityEvent({
      action: "admin.homepage_cms_publish",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "setting",
      targetId: "homepage_cms_published",
    });
    revalidatePath("/");
    revalidatePath("/admin");
    return {
      ok: true,
      kind: "success",
      message: "Homepage published and live cache invalidated.",
      config: check.config,
      hasDraft: false,
      hasPrevious: true,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to publish homepage configuration." };
  }
}

export async function discardHomepageCmsDraftAction(): Promise<HomepageCmsActionResult> {
  const actor = await requireFullAdminAccess();
  try {
    await discardHomepageCmsDraft();
    logSecurityEvent({
      action: "admin.homepage_cms_discard_draft",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "setting",
      targetId: "homepage_cms_draft",
    });
    revalidatePath("/admin");
    return {
      ok: true,
      kind: "info",
      message: "Unsaved homepage draft discarded.",
      hasDraft: false,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to discard homepage draft." };
  }
}

export async function restorePreviousHomepageCmsAction(): Promise<HomepageCmsActionResult> {
  const actor = await requireFullAdminAccess();
  try {
    const restored = await restorePreviousHomepageCms();
    if (!restored) {
      return { ok: false, kind: "error", message: "No previous published configuration available." };
    }
    logSecurityEvent({
      action: "admin.homepage_cms_restore",
      outcome: "SUCCESS",
      actorId: actor.id,
      actorRole: actor.role,
      targetType: "setting",
      targetId: "homepage_cms_published",
    });
    revalidatePath("/");
    revalidatePath("/admin");
    return {
      ok: true,
      kind: "success",
      message: "Previous published homepage configuration restored.",
      config: restored,
      hasDraft: false,
    };
  } catch {
    return { ok: false, kind: "error", message: "Unable to restore previous configuration." };
  }
}

export async function uploadHomepageAssetAction(
  formData: FormData
): Promise<{ ok: boolean; url?: string; message: string }> {
  await requireFullAdminAccess();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Please select an image file." };
  }
  try {
    const saved = await saveUploadedFile(file, "homepage");
    if (!saved?.url) {
      return { ok: false, message: "Unable to upload image." };
    }
    return { ok: true, url: saved.url, message: "Image uploaded. Publish to make it live." };
  } catch (error) {
    if (isUploadStorageError(error)) {
      return {
        ok: false,
        message: "Upload storage is unavailable in this environment. Provide an image URL or configure Vercel Blob.",
      };
    }
    return { ok: false, message: "Unable to upload image." };
  }
}

export async function linkGuardianStudentAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const guardianId = cleanValue(formData.get("guardianId"));
  const studentId = cleanValue(formData.get("studentId"));
  const relationship = cleanValue(formData.get("relationship")) || "Guardian";
  if (!guardianId || !studentId) {
    redirect(buildAdminRedirect("error=guardian-link-failed", "students"));
  }
  try {
    await adminLinkGuardianToStudent({
      guardianId,
      studentId,
      relationship,
      actorId: actor.id,
    });
  } catch {
    redirect(buildAdminRedirect("error=guardian-link-failed", "students"));
  }
  revalidatePath("/admin");
  revalidatePath("/parent");
  redirect(buildAdminRedirect("success=guardian-linked", "students"));
}

export async function revokeGuardianLinkAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const linkId = cleanValue(formData.get("linkId"));
  if (!linkId) {
    redirect(buildAdminRedirect("error=guardian-link-failed", "students"));
  }
  try {
    await adminRevokeGuardianLink({ linkId, actorId: actor.id });
  } catch {
    redirect(buildAdminRedirect("error=guardian-link-failed", "students"));
  }
  revalidatePath("/admin");
  revalidatePath("/parent");
  redirect(buildAdminRedirect("success=guardian-revoked", "students"));
}

export async function createRecurringSeriesAction(formData: FormData) {
  await requireFullAdminAccess();
  const title = cleanValue(formData.get("title"));
  const courseId = cleanValue(formData.get("courseId"));
  const teacherId = cleanValue(formData.get("teacherId"));
  const frequency = cleanValue(formData.get("frequency")) === "DAILY" ? "DAILY" : "WEEKLY";
  const startDate = cleanValue(formData.get("startDate"));
  const endDate = cleanValue(formData.get("endDate"));
  const localTime = cleanValue(formData.get("localTime")) || "19:00";
  const timezone = cleanValue(formData.get("timezone")) || "Asia/Karachi";
  const durationMinutes = Number(formData.get("durationMinutes") || 60);
  const daysOfWeek = formData
    .getAll("daysOfWeek")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

  if (!title || !courseId || !teacherId || !startDate) {
    redirect(buildAdminRedirect("error=live-class-create-failed", "live-classes"));
  }

  try {
    await createRecurringLiveClassSeries({
      title,
      courseId,
      teacherId,
      frequency,
      daysOfWeek,
      startDate,
      endDate: endDate || undefined,
      localTime,
      timezone,
      durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : 60,
      joinNote: cleanValue(formData.get("joinNote")) || undefined,
    });
  } catch {
    redirect(buildAdminRedirect("error=live-class-create-failed", "live-classes"));
  }

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");
  revalidatePath("/parent");
  redirect(buildAdminRedirect("success=live-class-created", "live-classes"));
}

export async function createCourseResourceAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const title = cleanValue(formData.get("title"));
  const courseId = cleanValue(formData.get("courseId"));
  const resourceType = cleanValue(formData.get("resourceType")) || "PDF";
  const externalUrl = cleanValue(formData.get("externalUrl"));
  const uploaded = await savePrivateUploadedFile(formData.get("resourceFile"), "lms/resources").catch(
    () => null
  );

  if (!title || !courseId || (!uploaded?.url && !externalUrl)) {
    redirect(buildAdminRedirect("error=resource-create-failed", view));
  }

  try {
    await createCourseResource({
      title,
      description: cleanValue(formData.get("description")) || undefined,
      resourceType,
      fileUrl: uploaded?.url || undefined,
      externalUrl: externalUrl || undefined,
      courseId,
      moduleTitle: cleanValue(formData.get("moduleTitle")) || undefined,
      status: "PUBLISHED",
      uploadedById: actor.id,
    });
  } catch {
    redirect(buildAdminRedirect("error=resource-create-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  redirect(buildAdminRedirect("success=resource-created", view));
}

export async function createAdminProgressReportAction(formData: FormData) {
  const actor = await requireFullAdminAccess();
  const view = cleanValue(formData.get("view")) || "operations";
  const studentId = cleanValue(formData.get("studentId"));
  const courseId = cleanValue(formData.get("courseId"));
  const periodType = (cleanValue(formData.get("periodType")) || "MONTHLY") as
    | "WEEKLY"
    | "MONTHLY"
    | "COMPLETION";
  const periodLabel = cleanValue(formData.get("periodLabel")) || "Current Month";
  const attendancePercent = Number(formData.get("attendancePercent") || 100);
  const completionPercent = Number(formData.get("completionPercent") || 0);
  const completedLessons = Number(formData.get("completedLessons") || 0);

  if (!studentId || !courseId) {
    redirect(buildAdminRedirect("error=report-create-failed", view));
  }

  try {
    await createStudentProgressReport({
      studentId,
      courseId,
      teacherId: cleanValue(formData.get("teacherId")) || actor.id,
      periodType,
      periodLabel,
      attendancePercent,
      completionPercent,
      completedLessons,
      quranReadingNote: cleanValue(formData.get("quranReadingNote")) || undefined,
      tajweedNote: cleanValue(formData.get("tajweedNote")) || undefined,
      teacherRemarks: cleanValue(formData.get("teacherRemarks")) || undefined,
      improvements: cleanValue(formData.get("improvements")) || undefined,
      publish: formData.get("publish") === "true",
    });
  } catch {
    redirect(buildAdminRedirect("error=report-create-failed", view));
  }

  revalidatePath("/admin");
  revalidatePath("/student");
  revalidatePath("/parent");
  redirect(buildAdminRedirect("success=report-created", view));
}
