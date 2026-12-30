"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  Info,
  Loader2,
  Plus,
  Power,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type {
  AdminCourseLocaleContent,
  AdminCourseRecord,
  CourseActionResult,
} from "@/app/(admin)/admin/actions";
import {
  COURSE_CATEGORY_OPTIONS,
  validateCourseStringListInput,
  validateCourseStructuredInfo,
  validateCurriculumModulesInput,
  type CourseCurriculumModule,
  type CourseStructuredInfo,
} from "@/data/courses";
import styles from "./DailySliderWorkspace.module.css";

type Props = {
  courses: AdminCourseRecord[];
  saveAction: (formData: FormData) => Promise<CourseActionResult>;
  toggleStatusAction: (formData: FormData) => Promise<CourseActionResult>;
  toggleFeaturedAction: (formData: FormData) => Promise<CourseActionResult>;
  deleteAction: (formData: FormData) => Promise<CourseActionResult>;
};

type EditorSection = "basic" | "info" | "curriculum";
type LangTab = "en" | "ur" | "ar";

function createModule(index: number): CourseCurriculumModule {
  return {
    id: `mod-${Date.now().toString(36)}-${index}`,
    title: "",
    description: "",
    topics: [""],
  };
}

function createEmptyDraft() {
  return {
    id: "",
    slug: "",
    category: "Qaida",
    level: "All Levels",
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    featured: true,
    displayOrder: "10",
    price: "0",
    existingImage: "",
    imageUrl: "",
    titleEn: "",
    titleUr: "",
    titleAr: "",
    descriptionEn: "",
    descriptionUr: "",
    descriptionAr: "",
    whatsappEn: "",
    whatsappUr: "",
    ageGroup: "",
    audience: "",
    courseDuration: "",
    classDuration: "",
    daysPerWeek: "",
    learningMode: "",
    prerequisites: "",
    enrollmentInfo: "",
    instructorName: "",
  };
}

function swapItems<T>(list: T[], indexA: number, indexB: number): T[] {
  if (indexB < 0 || indexB >= list.length) return list;
  const copy = [...list];
  const temp = copy[indexA];
  copy[indexA] = copy[indexB];
  copy[indexB] = temp;
  return copy;
}

export function CoursesWorkspace({
  courses,
  saveAction,
  toggleStatusAction,
  toggleFeaturedAction,
  deleteAction,
}: Props) {
  const router = useRouter();
  const formTopRef = useRef<HTMLDivElement>(null);
  const saveLockRef = useRef(false);

  const [items, setItems] = useState<AdminCourseRecord[]>(courses);
  const [section, setSection] = useState<EditorSection>("basic");
  const [langTab, setLangTab] = useState<LangTab>("en");
  const [showPreview, setShowPreview] = useState(false);

  const [draft, setDraft] = useState(createEmptyDraft);
  const [modules, setModules] = useState<CourseCurriculumModule[]>([]);
  const [outcomes, setOutcomes] = useState<string[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>("");
  const [removeExistingImage, setRemoveExistingImage] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [featuredFilter, setFeaturedFilter] = useState("ALL");

  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<AdminCourseRecord | null>(null);
  const [pendingRemoveModuleIdx, setPendingRemoveModuleIdx] = useState<number | null>(null);

  const [toast, setToast] = useState<{
    id: number;
    kind: "success" | "info" | "error" | "loading";
    message: string;
  } | null>(null);

  function showToast(
    kind: "success" | "info" | "error" | "loading",
    message: string
  ) {
    const id = Date.now();
    setToast({ id, kind, message });
    if (kind !== "loading") {
      setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 3600);
    }
  }

  function resetDraft() {
    if (imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setDraft(createEmptyDraft());
    setModules([]);
    setOutcomes([]);
    setImageFile(null);
    setImagePreviewUrl("");
    setRemoveExistingImage(false);
    setFormError("");
    setPendingRemoveModuleIdx(null);
  }

  function startEdit(course: AdminCourseRecord) {
    const lc: AdminCourseLocaleContent = course.localeContent || {};
    const info: CourseStructuredInfo = lc.structuredInfo || {};
    setDraft({
      id: course.id,
      slug: course.slug,
      category: lc.category || "Qaida",
      level: course.level || "All Levels",
      status: course.status,
      featured: course.featured,
      displayOrder: typeof lc.order === "number" ? String(lc.order) : "10",
      price: String(course.price || 0),
      existingImage: lc.image || "",
      imageUrl: lc.image || "",
      titleEn: lc.title?.en || course.title || "",
      titleUr: lc.title?.ur || "",
      titleAr: lc.title?.ar || "",
      descriptionEn: lc.description?.en || course.description || "",
      descriptionUr: lc.description?.ur || "",
      descriptionAr: lc.description?.ar || "",
      whatsappEn: lc.whatsappMessage?.en || "",
      whatsappUr: lc.whatsappMessage?.ur || "",
      ageGroup: info.ageGroup || "",
      audience: info.audience || "",
      courseDuration: info.courseDuration || course.duration || "",
      classDuration: info.classDuration || "",
      daysPerWeek: info.daysPerWeek || "",
      learningMode: info.learningMode || "",
      prerequisites: info.prerequisites || "",
      enrollmentInfo: info.enrollmentInfo || "",
      instructorName: info.instructorName || course.teacherName || "",
    });
    setModules(
      Array.isArray(lc.curriculumModules)
        ? lc.curriculumModules.map((m, idx) => ({
            id: m.id || `mod-${idx + 1}`,
            title: m.title || "",
            description: m.description || "",
            topics: Array.isArray(m.topics) && m.topics.length ? [...m.topics] : [""],
          }))
        : []
    );
    setOutcomes(Array.isArray(lc.outcomes) ? [...lc.outcomes] : []);
    if (imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(null);
    setImagePreviewUrl(lc.image || "");
    setRemoveExistingImage(false);
    setFormError("");
    setPendingRemoveModuleIdx(null);
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || saveLockRef.current) return;
    setFormError("");

    if (!draft.titleEn.trim() && !draft.titleUr.trim() && !draft.titleAr.trim()) {
      setSection("basic");
      setFormError("Please provide a course title (English, Urdu, or Arabic).");
      return;
    }

    if (!draft.descriptionEn.trim() && !draft.descriptionUr.trim() && !draft.descriptionAr.trim()) {
      setSection("basic");
      setFormError("Please provide a course description.");
      return;
    }

    const modulesCheck = validateCurriculumModulesInput(modules);
    if (!modulesCheck.ok) {
      setSection("curriculum");
      setFormError(modulesCheck.message);
      return;
    }

    const outcomesCheck = validateCourseStringListInput(outcomes, "Learning outcomes");
    if (!outcomesCheck.ok) {
      setSection("curriculum");
      setFormError(outcomesCheck.message);
      return;
    }

    const structuredInfo: CourseStructuredInfo = {
      ageGroup: draft.ageGroup.trim() || undefined,
      audience: draft.audience.trim() || undefined,
      courseDuration: draft.courseDuration.trim() || undefined,
      classDuration: draft.classDuration.trim() || undefined,
      daysPerWeek: draft.daysPerWeek.trim() || undefined,
      learningMode: draft.learningMode.trim() || undefined,
      prerequisites: draft.prerequisites.trim() || undefined,
      enrollmentInfo: draft.enrollmentInfo.trim() || undefined,
      instructorName: draft.instructorName.trim() || undefined,
    };

    const infoCheck = validateCourseStructuredInfo(structuredInfo);
    if (!infoCheck.ok) {
      setSection("info");
      setFormError(infoCheck.message);
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);
    showToast("loading", draft.id ? "Updating course..." : "Saving course...");

    try {
      const formData = new FormData();
      if (draft.id) formData.set("id", draft.id);
      formData.set("slug", draft.slug.trim());
      formData.set("category", draft.category);
      formData.set("level", draft.level);
      formData.set("status", draft.status);
      formData.set("featured", draft.featured ? "true" : "false");
      formData.set("displayOrder", draft.displayOrder || "10");
      formData.set("price", draft.price || "0");
      formData.set("duration", draft.courseDuration.trim() || "Flexible schedule");
      formData.set("existingImage", removeExistingImage ? "" : draft.existingImage.trim());
      formData.set("imageUrl", removeExistingImage ? "" : draft.imageUrl.trim());
      if (removeExistingImage) formData.set("removeImage", "true");
      if (imageFile) formData.set("imageFile", imageFile);

      formData.set("title", draft.titleEn.trim());
      formData.set("titleUrdu", draft.titleUr.trim());
      formData.set("titleArabic", draft.titleAr.trim());
      formData.set("description", draft.descriptionEn.trim());
      formData.set("descriptionUrdu", draft.descriptionUr.trim());
      formData.set("descriptionArabic", draft.descriptionAr.trim());
      formData.set("whatsappMessage", draft.whatsappEn.trim());
      formData.set("whatsappMessageUrdu", draft.whatsappUr.trim());

      formData.set("curriculumModulesJson", JSON.stringify(modulesCheck.modules));
      formData.set("outcomesJson", JSON.stringify(outcomesCheck.items));
      formData.set("structuredInfoJson", JSON.stringify(infoCheck.info));

      const res = await saveAction(formData);
      if (!res.ok) {
        setFormError(res.message);
        showToast("error", res.message);
        return;
      }

      if (res.courses) setItems(res.courses);
      resetDraft();
      showToast("success", res.message);
      router.refresh();
    } catch {
      const msg = "Unable to save course. Please try again.";
      setFormError(msg);
      showToast("error", msg);
    } finally {
      saveLockRef.current = false;
      setIsSaving(false);
    }
  }

  async function handleToggleStatus(course: AdminCourseRecord) {
    if (busyId) return;
    setBusyId(course.id);
    const nextStatus = course.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    showToast("loading", nextStatus === "PUBLISHED" ? "Publishing course..." : "Moving to draft...");

    try {
      const fd = new FormData();
      fd.set("id", course.id);
      fd.set("status", nextStatus);
      const res = await toggleStatusAction(fd);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.courses) setItems(res.courses);
      showToast("info", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to update course status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleFeatured(course: AdminCourseRecord) {
    if (busyId) return;
    setBusyId(course.id);
    const nextFeatured = !course.featured;
    showToast("loading", "Updating featured status...");

    try {
      const fd = new FormData();
      fd.set("id", course.id);
      fd.set("featured", nextFeatured ? "true" : "false");
      const res = await toggleFeaturedAction(fd);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.courses) setItems(res.courses);
      showToast("info", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to update featured status.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || busyId) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusyId(target.id);
    showToast("loading", "Deleting course...");

    try {
      const fd = new FormData();
      fd.set("id", target.id);
      const res = await deleteAction(fd);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.courses) setItems(res.courses);
      if (draft.id === target.id) resetDraft();
      showToast("success", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to delete course.");
    } finally {
      setBusyId(null);
    }
  }

  const filteredItems = items.filter((course) => {
    if (statusFilter !== "ALL" && course.status !== statusFilter) return false;
    if (featuredFilter === "FEATURED" && !course.featured) return false;
    if (featuredFilter === "STANDARD" && course.featured) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [
        course.title,
        course.slug,
        course.description,
        course.localeContent?.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const isEditing = Boolean(draft.id);

  return (
    <div className={styles.workspace} ref={formTopRef}>
      {toast ? (
        <div
          className={`${styles.toast} ${
            toast.kind === "success"
              ? styles.toastSuccess
              : toast.kind === "error"
                ? styles.toastError
                : toast.kind === "info"
                  ? styles.toastInfo
                  : styles.toastLoading
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.kind === "success" ? <CheckCircle2 size={16} /> : null}
          {toast.kind === "error" ? <AlertCircle size={16} /> : null}
          {toast.kind === "info" ? <Info size={16} /> : null}
          {toast.kind === "loading" ? <Loader2 size={16} className={styles.spin} /> : null}
          <span>{toast.message}</span>
        </div>
      ) : null}

      <div className={styles.grid}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.eyebrow}>
                {isEditing ? "Edit Course" : "Add New Course"}
              </span>
              <h2>{isEditing ? "Update Course & Curriculum" : "Create Course"}</h2>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => setShowPreview((p) => !p)}
              >
                <Eye size={14} /> {showPreview ? "Hide Preview" : "Preview"}
              </button>
              {isEditing ? (
                <button type="button" className={styles.ghostButton} onClick={resetDraft}>
                  <X size={14} /> Cancel
                </button>
              ) : null}
            </div>
          </div>

          <div className={styles.langTabs} role="tablist" aria-label="Course editor sections">
            <button
              type="button"
              role="tab"
              aria-selected={section === "basic"}
              className={`${styles.langTab} ${section === "basic" ? styles.langTabActive : ""}`}
              onClick={() => setSection("basic")}
            >
              Basic Info
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === "info"}
              className={`${styles.langTab} ${section === "info" ? styles.langTabActive : ""}`}
              onClick={() => setSection("info")}
            >
              Course Information
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === "curriculum"}
              className={`${styles.langTab} ${section === "curriculum" ? styles.langTabActive : ""}`}
              onClick={() => setSection("curriculum")}
            >
              Course Outline &amp; Curriculum ({modules.length})
            </button>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            {section === "basic" ? (
              <>
                <div className={styles.langTabs} role="tablist" aria-label="Language fields">
                  {(["en", "ur", "ar"] as LangTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={langTab === tab}
                      className={`${styles.langTab} ${langTab === tab ? styles.langTabActive : ""}`}
                      onClick={() => setLangTab(tab)}
                    >
                      {tab === "en" ? "English" : tab === "ur" ? "Urdu" : "Arabic"}
                    </button>
                  ))}
                </div>

                {langTab === "en" ? (
                  <>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Course Title (EN) *</span>
                      <input
                        className={styles.input}
                        value={draft.titleEn}
                        onChange={(e) => setDraft((p) => ({ ...p, titleEn: e.target.value }))}
                        placeholder="e.g., Quran Nazirah & Tajweed"
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Description (EN) *</span>
                      <textarea
                        rows={3}
                        className={styles.textarea}
                        value={draft.descriptionEn}
                        onChange={(e) => setDraft((p) => ({ ...p, descriptionEn: e.target.value }))}
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Custom WhatsApp Message (EN)</span>
                      <input
                        className={styles.input}
                        value={draft.whatsappEn}
                        onChange={(e) => setDraft((p) => ({ ...p, whatsappEn: e.target.value }))}
                        placeholder="Optional custom WhatsApp enrollment message"
                      />
                    </label>
                  </>
                ) : null}

                {langTab === "ur" ? (
                  <>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Course Title (UR)</span>
                      <input
                        dir="rtl"
                        className={styles.input}
                        value={draft.titleUr}
                        onChange={(e) => setDraft((p) => ({ ...p, titleUr: e.target.value }))}
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Description (UR)</span>
                      <textarea
                        dir="rtl"
                        rows={3}
                        className={styles.textarea}
                        value={draft.descriptionUr}
                        onChange={(e) => setDraft((p) => ({ ...p, descriptionUr: e.target.value }))}
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Custom WhatsApp Message (UR)</span>
                      <input
                        dir="rtl"
                        className={styles.input}
                        value={draft.whatsappUr}
                        onChange={(e) => setDraft((p) => ({ ...p, whatsappUr: e.target.value }))}
                      />
                    </label>
                  </>
                ) : null}

                {langTab === "ar" ? (
                  <>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Course Title (AR)</span>
                      <input
                        dir="rtl"
                        className={styles.input}
                        value={draft.titleAr}
                        onChange={(e) => setDraft((p) => ({ ...p, titleAr: e.target.value }))}
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Description (AR)</span>
                      <textarea
                        dir="rtl"
                        rows={3}
                        className={styles.textarea}
                        value={draft.descriptionAr}
                        onChange={(e) => setDraft((p) => ({ ...p, descriptionAr: e.target.value }))}
                      />
                    </label>
                  </>
                ) : null}

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Category</span>
                    <select
                      className={styles.select}
                      value={draft.category}
                      onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
                    >
                      {COURSE_CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Learning Level</span>
                    <select
                      className={styles.select}
                      value={draft.level}
                      onChange={(e) => setDraft((p) => ({ ...p, level: e.target.value }))}
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                      <option value="All Levels">All Levels</option>
                    </select>
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Publication Status</span>
                    <select
                      className={styles.select}
                      value={draft.status}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          status: e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                        }))
                      }
                    >
                      <option value="PUBLISHED">Published (Live)</option>
                      <option value="DRAFT">Draft (Unpublished)</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Display Order</span>
                    <input
                      type="number"
                      min={1}
                      className={styles.input}
                      value={draft.displayOrder}
                      onChange={(e) => setDraft((p) => ({ ...p, displayOrder: e.target.value }))}
                    />
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Slug (optional)</span>
                    <input
                      className={styles.input}
                      value={draft.slug}
                      onChange={(e) => setDraft((p) => ({ ...p, slug: e.target.value }))}
                      placeholder="auto-generated-from-title"
                    />
                  </label>
                  <label className={styles.field} style={{ justifyContent: "center" }}>
                    <span className={styles.fieldLabel}>Homepage Featured</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", minHeight: "38px" }}>
                      <input
                        type="checkbox"
                        checked={draft.featured}
                        onChange={(e) => setDraft((p) => ({ ...p, featured: e.target.checked }))}
                      />
                      <span>Feature on Homepage</span>
                    </span>
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Course Image Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        if (imagePreviewUrl.startsWith("blob:")) {
                          URL.revokeObjectURL(imagePreviewUrl);
                        }
                        setImageFile(file);
                        setRemoveExistingImage(false);
                        setImagePreviewUrl(
                          file ? URL.createObjectURL(file) : draft.imageUrl || draft.existingImage
                        );
                      }}
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Or Image URL</span>
                    <input
                      className={styles.input}
                      value={draft.imageUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((p) => ({ ...p, imageUrl: val }));
                        setRemoveExistingImage(false);
                        if (!imageFile) setImagePreviewUrl(val);
                      }}
                      placeholder="/images/courses/..."
                    />
                  </label>
                </div>

                {imagePreviewUrl || draft.existingImage ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px",
                      borderRadius: "10px",
                      border: "1px solid var(--border)",
                      background: "var(--surface-soft)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreviewUrl || draft.existingImage}
                      alt="Course cover preview"
                      style={{
                        width: "84px",
                        height: "56px",
                        objectFit: "cover",
                        borderRadius: "8px",
                        border: "1px solid var(--border)",
                      }}
                    />
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {imageFile || (draft.imageUrl && draft.imageUrl !== draft.existingImage) ? (
                        <button
                          type="button"
                          className={styles.ghostButton}
                          onClick={() => {
                            if (imagePreviewUrl.startsWith("blob:")) {
                              URL.revokeObjectURL(imagePreviewUrl);
                            }
                            setImageFile(null);
                            setDraft((p) => ({ ...p, imageUrl: p.existingImage }));
                            setImagePreviewUrl(draft.existingImage);
                            setRemoveExistingImage(false);
                          }}
                        >
                          Cancel Replacement
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className={styles.ghostButton}
                        onClick={() => {
                          if (imagePreviewUrl.startsWith("blob:")) {
                            URL.revokeObjectURL(imagePreviewUrl);
                          }
                          setImageFile(null);
                          setImagePreviewUrl("");
                          setDraft((p) => ({ ...p, imageUrl: "", existingImage: "" }));
                          setRemoveExistingImage(true);
                        }}
                      >
                        Remove Image
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}

            {section === "info" ? (
              <>
                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Course Duration</span>
                    <input
                      className={styles.input}
                      value={draft.courseDuration}
                      onChange={(e) => setDraft((p) => ({ ...p, courseDuration: e.target.value }))}
                      placeholder="e.g., 8 Weeks or Ongoing"
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Class Duration</span>
                    <input
                      className={styles.input}
                      value={draft.classDuration}
                      onChange={(e) => setDraft((p) => ({ ...p, classDuration: e.target.value }))}
                      placeholder="e.g., 30 mins / session"
                    />
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Days Per Week</span>
                    <input
                      className={styles.input}
                      value={draft.daysPerWeek}
                      onChange={(e) => setDraft((p) => ({ ...p, daysPerWeek: e.target.value }))}
                      placeholder="e.g., 3–5 days / week"
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Learning Mode</span>
                    <input
                      className={styles.input}
                      value={draft.learningMode}
                      onChange={(e) => setDraft((p) => ({ ...p, learningMode: e.target.value }))}
                      placeholder="e.g., Live 1-on-1 Online"
                    />
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Age Group</span>
                    <input
                      className={styles.input}
                      value={draft.ageGroup}
                      onChange={(e) => setDraft((p) => ({ ...p, ageGroup: e.target.value }))}
                      placeholder="e.g., Ages 5–14 or All Ages"
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Audience</span>
                    <input
                      className={styles.input}
                      value={draft.audience}
                      onChange={(e) => setDraft((p) => ({ ...p, audience: e.target.value }))}
                      placeholder="e.g., Children & Adults"
                    />
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Instructor</span>
                    <input
                      className={styles.input}
                      value={draft.instructorName}
                      onChange={(e) => setDraft((p) => ({ ...p, instructorName: e.target.value }))}
                      placeholder="e.g., Shaykh Abu Ibrahim"
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Enrollment Information</span>
                    <input
                      className={styles.input}
                      value={draft.enrollmentInfo}
                      onChange={(e) => setDraft((p) => ({ ...p, enrollmentInfo: e.target.value }))}
                      placeholder="e.g., Free enrollment / Open"
                    />
                  </label>
                </div>

                <div className={styles.split}>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Prerequisites</span>
                    <input
                      className={styles.input}
                      value={draft.prerequisites}
                      onChange={(e) => setDraft((p) => ({ ...p, prerequisites: e.target.value }))}
                      placeholder="Optional prerequisites"
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.fieldLabel}>Fee (USD, 0 for Free)</span>
                    <input
                      type="number"
                      min={0}
                      className={styles.input}
                      value={draft.price}
                      onChange={(e) => setDraft((p) => ({ ...p, price: e.target.value }))}
                    />
                  </label>
                </div>
              </>
            ) : null}

            {section === "curriculum" ? (
              <div style={{ display: "grid", gap: "18px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.95rem" }}>Curriculum Modules</strong>
                  <button
                    type="button"
                    className={styles.secondaryAction}
                    onClick={() => setModules((prev) => [...prev, createModule(prev.length + 1)])}
                  >
                    <Plus size={14} /> + Add Module
                  </button>
                </div>

                {modules.length === 0 ? (
                  <p className={styles.hint}>
                    No structured modules added yet. Click &ldquo;+ Add Module&rdquo; to build an expandable course outline.
                  </p>
                ) : null}

                {modules.map((mod, mIdx) => (
                  <div
                    key={mod.id}
                    style={{
                      padding: "14px",
                      borderRadius: "12px",
                      border: "1px solid var(--border)",
                      background: "var(--surface-soft)",
                      display: "grid",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                      <strong>Module {mIdx + 1}</strong>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className={styles.ghostButton}
                          disabled={mIdx === 0}
                          onClick={() => setModules((prev) => swapItems(prev, mIdx, mIdx - 1))}
                          aria-label="Move Up"
                        >
                          <ArrowUp size={13} /> Move Up
                        </button>
                        <button
                          type="button"
                          className={styles.ghostButton}
                          disabled={mIdx === modules.length - 1}
                          onClick={() => setModules((prev) => swapItems(prev, mIdx, mIdx + 1))}
                          aria-label="Move Down"
                        >
                          <ArrowDown size={13} /> Move Down
                        </button>
                        {pendingRemoveModuleIdx === mIdx ? (
                          <>
                            <button
                              type="button"
                              className={styles.dangerButton}
                              onClick={() => {
                                setModules((prev) => prev.filter((_, idx) => idx !== mIdx));
                                setPendingRemoveModuleIdx(null);
                              }}
                            >
                              Confirm Remove
                            </button>
                            <button
                              type="button"
                              className={styles.ghostButton}
                              onClick={() => setPendingRemoveModuleIdx(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={styles.ghostButton}
                            onClick={() => setPendingRemoveModuleIdx(mIdx)}
                          >
                            <Trash2 size={13} /> Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Module Title *</span>
                      <input
                        className={styles.input}
                        value={mod.title}
                        onChange={(e) =>
                          setModules((prev) =>
                            prev.map((item, idx) =>
                              idx === mIdx ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        placeholder="e.g., Module 1 — Fundamentals"
                      />
                    </label>

                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Module Description (optional)</span>
                      <input
                        className={styles.input}
                        value={mod.description || ""}
                        onChange={(e) =>
                          setModules((prev) =>
                            prev.map((item, idx) =>
                              idx === mIdx ? { ...item, description: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Optional summary of this module"
                      />
                    </label>

                    <div style={{ display: "grid", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span className={styles.fieldLabel}>Topics ({mod.topics.length})</span>
                        <button
                          type="button"
                          className={styles.ghostButton}
                          onClick={() =>
                            setModules((prev) =>
                              prev.map((item, idx) =>
                                idx === mIdx ? { ...item, topics: [...item.topics, ""] } : item
                              )
                            )
                          }
                        >
                          <Plus size={13} /> + Add Topic
                        </button>
                      </div>

                      {mod.topics.map((topic, tIdx) => (
                        <div key={`${mod.id}-topic-${tIdx}`} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <input
                            className={styles.input}
                            value={topic}
                            onChange={(e) =>
                              setModules((prev) =>
                                prev.map((item, idx) =>
                                  idx === mIdx
                                    ? {
                                        ...item,
                                        topics: item.topics.map((t, j) =>
                                          j === tIdx ? e.target.value : t
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                            placeholder={`Topic ${tIdx + 1}`}
                          />
                          <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={tIdx === 0}
                            onClick={() =>
                              setModules((prev) =>
                                prev.map((item, idx) =>
                                  idx === mIdx
                                    ? { ...item, topics: swapItems(item.topics, tIdx, tIdx - 1) }
                                    : item
                                )
                              )
                            }
                            title="Move Up"
                            aria-label="Move topic up"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={tIdx === mod.topics.length - 1}
                            onClick={() =>
                              setModules((prev) =>
                                prev.map((item, idx) =>
                                  idx === mIdx
                                    ? { ...item, topics: swapItems(item.topics, tIdx, tIdx + 1) }
                                    : item
                                )
                              )
                            }
                            title="Move Down"
                            aria-label="Move topic down"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            className={styles.ghostButton}
                            disabled={mod.topics.length <= 1}
                            onClick={() =>
                              setModules((prev) =>
                                prev.map((item, idx) =>
                                  idx === mIdx
                                    ? { ...item, topics: item.topics.filter((_, j) => j !== tIdx) }
                                    : item
                                )
                              )
                            }
                            title="Remove"
                            aria-label="Remove topic"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "14px", display: "grid", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                    <strong style={{ fontSize: "0.95rem" }}>Learning Outcomes ({outcomes.length})</strong>
                    <button
                      type="button"
                      className={styles.secondaryAction}
                      onClick={() => setOutcomes((prev) => [...prev, ""])}
                    >
                      <Plus size={14} /> + Add Outcome
                    </button>
                  </div>

                  {outcomes.map((outcome, oIdx) => (
                    <div key={`outcome-${oIdx}`} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      <input
                        className={styles.input}
                        value={outcome}
                        onChange={(e) =>
                          setOutcomes((prev) =>
                            prev.map((item, idx) => (idx === oIdx ? e.target.value : item))
                          )
                        }
                        placeholder={`Outcome ${oIdx + 1}`}
                      />
                      <button
                        type="button"
                        className={styles.ghostButton}
                        disabled={oIdx === 0}
                        onClick={() => setOutcomes((prev) => swapItems(prev, oIdx, oIdx - 1))}
                        aria-label="Move outcome up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        disabled={oIdx === outcomes.length - 1}
                        onClick={() => setOutcomes((prev) => swapItems(prev, oIdx, oIdx + 1))}
                        aria-label="Move outcome down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        onClick={() => setOutcomes((prev) => prev.filter((_, idx) => idx !== oIdx))}
                        aria-label="Remove outcome"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {showPreview ? (
              <div
                style={{
                  padding: "14px",
                  borderRadius: "12px",
                  border: "1px solid rgba(6, 78, 59, 0.2)",
                  background: "var(--surface-soft)",
                  display: "grid",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--primary-dark)" }}>
                  <BookOpen size={15} />
                  <strong>Curriculum Preview</strong>
                </div>
                <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-light)" }}>
                  {[draft.level, draft.courseDuration, draft.classDuration, draft.learningMode]
                    .filter(Boolean)
                    .join(" • ") || "Configure Course Information to preview schedule & mode."}
                </p>
                {modules.length > 0 ? (
                  modules.map((m, idx) => (
                    <div key={m.id} style={{ fontSize: "0.84rem" }}>
                      <strong>
                        Module {idx + 1}: {m.title || "(Untitled)"}
                      </strong>
                      <ul style={{ margin: "4px 0 0", paddingInlineStart: "18px" }}>
                        {m.topics.filter((t) => t.trim()).map((t, j) => (
                          <li key={j}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                ) : (
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-light)" }}>
                    No modules added yet.
                  </p>
                )}
              </div>
            ) : null}

            {formError ? (
              <p className={styles.formError} role="alert">
                <AlertCircle size={15} /> {formError}
              </p>
            ) : null}

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryButton} disabled={isSaving}>
                {isSaving ? <Loader2 size={15} className={styles.spin} /> : null}
                {isEditing ? "Save Changes" : "Create Course"}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.eyebrow}>Catalog ({filteredItems.length})</span>
              <h2>Published &amp; Draft Courses</h2>
            </div>
          </div>

          <div className={styles.toolbar}>
            <div className={styles.searchBox}>
              <Search size={15} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses..."
                aria-label="Search courses"
              />
            </div>

            <select
              className={styles.select}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter courses by status"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              className={styles.select}
              value={featuredFilter}
              onChange={(e) => setFeaturedFilter(e.target.value)}
              aria-label="Filter featured courses"
            >
              <option value="ALL">All courses</option>
              <option value="FEATURED">Featured</option>
              <option value="STANDARD">Standard</option>
            </select>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Outline</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((course) => {
                  const moduleCount = course.localeContent?.curriculumModules?.length || 0;
                  return (
                    <tr key={course.id}>
                      <td>
                        <strong>{course.title}</strong>
                        <div className={styles.subMeta}>
                          {[course.localeContent?.category, course.level, course.duration]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      </td>
                      <td>
                        <span className={styles.pillCategory}>
                          {moduleCount > 0 ? `${moduleCount} modules` : "Legacy"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            course.status === "PUBLISHED" ? styles.pillActive : styles.pillMuted
                          }
                        >
                          {course.status}
                        </span>
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            className={styles.iconButton}
                            onClick={() => startEdit(course)}
                            title="Edit course & curriculum"
                            aria-label={`Edit ${course.title}`}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconButton}
                            disabled={busyId === course.id}
                            onClick={() => handleToggleFeatured(course)}
                            title={course.featured ? "Remove from homepage featured" : "Feature on homepage"}
                            aria-label={`Toggle featured for ${course.title}`}
                          >
                            <Star size={14} fill={course.featured ? "currentColor" : "none"} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconButton}
                            disabled={busyId === course.id}
                            onClick={() => handleToggleStatus(course)}
                            title={course.status === "PUBLISHED" ? "Move to draft" : "Publish"}
                            aria-label={`Toggle status for ${course.title}`}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconButtonDanger}
                            disabled={busyId === course.id}
                            onClick={() => setPendingDelete(course)}
                            title="Delete course"
                            aria-label={`Delete ${course.title}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {pendingDelete ? (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <h3>Delete Course?</h3>
            <p>
              Are you sure you want to delete <strong>{pendingDelete.title}</strong>? This action
              cannot be undone.
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button type="button" className={styles.dangerButton} onClick={confirmDelete}>
                Delete Course
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
