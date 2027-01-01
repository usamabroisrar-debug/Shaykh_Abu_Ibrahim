"use client";

import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Edit3,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  Plus,
  Power,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { AdminBookRecord, BookActionResult } from "@/app/(admin)/admin/actions";
import {
  BOOK_CATEGORY_MAX_LENGTH,
  CUSTOM_BOOK_CATEGORY_VALUE,
  PREDEFINED_BOOK_CATEGORIES,
  matchPredefinedBookCategory,
  mergeBookCategoryOptions,
  validateBookCategoryInput,
} from "@/data/books";
import styles from "./DailySliderWorkspace.module.css";

type Props = {
  books: AdminBookRecord[];
  saveAction: (formData: FormData) => Promise<BookActionResult>;
  toggleAction: (formData: FormData) => Promise<BookActionResult>;
  deleteAction: (formData: FormData) => Promise<BookActionResult>;
};

type LangTab = "en" | "ur" | "ar";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_COVER_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
]);

function createEmptyDraft() {
  return {
    id: "",
    slug: "",
    author: "",
    language: "English",
    category: "Quran",
    customCategory: "",
    format: "PDF Guide",
    pages: "32",
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    fileUrl: "",
    coverUrl: "",
    titleEn: "",
    titleUr: "",
    titleAr: "",
    summaryEn: "",
    summaryUr: "",
    summaryAr: "",
    featuredNoteEn: "",
    featuredNoteUr: "",
    featuredNoteAr: "",
    editionPdfUrl_ur: "",
    editionCoverUrl_ur: "",
    editionTranslator_ur: "",
    editionStatus_ur: "DRAFT" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    editionPdfUrl_en: "",
    editionCoverUrl_en: "",
    editionTranslator_en: "",
    editionStatus_en: "DRAFT" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    editionPdfUrl_ar: "",
    editionCoverUrl_ar: "",
    editionTranslator_ar: "",
    editionStatus_ar: "DRAFT" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
  };
}

export function BooksWorkspace({
  books,
  saveAction,
  toggleAction,
  deleteAction,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState<AdminBookRecord[]>(books);
  const [prevBooks, setPrevBooks] = useState<AdminBookRecord[]>(books);
  const [langTab, setLangTab] = useState<LangTab>("en");
  const [draft, setDraft] = useState(createEmptyDraft);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [editionPdfFiles, setEditionPdfFiles] = useState<Partial<Record<LangTab, File | null>>>({});
  const [editionCoverFiles, setEditionCoverFiles] = useState<Partial<Record<LangTab, File | null>>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminBookRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [languageFilter, setLanguageFilter] = useState("ALL");

  const [toast, setToast] = useState<{
    id: number;
    kind: "success" | "error" | "info" | "loading";
    message: string;
  } | null>(null);

  const formTopRef = useRef<HTMLDivElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const bookFileInputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);
  const saveLockRef = useRef(false);
  const actionLockRef = useRef(false);
  const deleteLockRef = useRef(false);

  if (books !== prevBooks) {
    setPrevBooks(books);
    setItems(books);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (coverPreviewUrl && coverPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(coverPreviewUrl);
      }
    };
  }, [coverPreviewUrl]);

  function showToast(kind: "success" | "error" | "info" | "loading", message: string) {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, kind, message });
    if (kind !== "loading") {
      timerRef.current = window.setTimeout(() => setToast(null), 3500);
    }
  }

  const publishedCount = items.filter((b) => b.status === "PUBLISHED").length;
  const draftCount = items.filter((b) => b.status !== "PUBLISHED").length;
  const isEditing = Boolean(draft.id);
  const activePreview = coverPreviewUrl || draft.coverUrl;

  const availableLanguages = Array.from(
    new Set([
      "English",
      "Urdu",
      "Arabic",
      ...items.map((b) => (b.language || "").trim()).filter(Boolean),
    ])
  );

  const hasFilters = Boolean(
    searchQuery.trim() ||
      categoryFilter !== "ALL" ||
      statusFilter !== "ALL" ||
      languageFilter !== "ALL"
  );

  const filteredItems = items.filter((book) => {
    if (categoryFilter !== "ALL" && book.category.toLowerCase() !== categoryFilter.toLowerCase()) {
      return false;
    }
    if (statusFilter !== "ALL" && book.status !== statusFilter) {
      return false;
    }
    if (
      languageFilter !== "ALL" &&
      (book.language || "").toLowerCase() !== languageFilter.toLowerCase()
    ) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      book.title,
      book.author,
      book.summary,
      book.category,
      book.language,
      book.localeContent?.title?.en,
      book.localeContent?.title?.ur,
      book.localeContent?.title?.ar,
    ]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });

  function clearFileSelections() {
    if (coverPreviewUrl && coverPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setCoverFile(null);
    setCoverPreviewUrl("");
    setBookFile(null);
    setEditionPdfFiles({});
    setEditionCoverFiles({});
    if (coverInputRef.current) coverInputRef.current.value = "";
    if (bookFileInputRef.current) bookFileInputRef.current.value = "";
  }

  function resetDraft() {
    setDraft(createEmptyDraft());
    setFormError("");
    clearFileSelections();
  }

  function startEdit(book: AdminBookRecord) {
    clearFileSelections();
    const matchedPredefined = matchPredefinedBookCategory(book.category);
    const edByLang = new Map((book.editions || []).map((e) => [e.language, e]));
    const urEd = edByLang.get("ur");
    const enEd = edByLang.get("en");
    const arEd = edByLang.get("ar");
    setDraft({
      id: book.id,
      slug: book.slug,
      author: book.author || "",
      language: book.language || "English",
      category: matchedPredefined ?? CUSTOM_BOOK_CATEGORY_VALUE,
      customCategory: matchedPredefined ? "" : book.category || "",
      format: book.format || "PDF Guide",
      pages: String(book.pages || 1),
      status: book.status,
      fileUrl: book.fileUrl || "",
      coverUrl: book.coverUrl || "",
      titleEn: enEd?.title || book.localeContent?.title?.en || book.title || "",
      titleUr: urEd?.title || book.localeContent?.title?.ur || "",
      titleAr: arEd?.title || book.localeContent?.title?.ar || "",
      summaryEn: enEd?.description || book.localeContent?.summary?.en || book.summary || "",
      summaryUr: urEd?.description || book.localeContent?.summary?.ur || "",
      summaryAr: arEd?.description || book.localeContent?.summary?.ar || "",
      featuredNoteEn: book.localeContent?.featuredNote?.en || book.featuredNote || "",
      featuredNoteUr: book.localeContent?.featuredNote?.ur || "",
      featuredNoteAr: book.localeContent?.featuredNote?.ar || "",
      editionPdfUrl_ur: urEd?.pdfUrl || "",
      editionCoverUrl_ur: urEd?.coverUrl || "",
      editionTranslator_ur: urEd?.translator || "",
      editionStatus_ur: urEd?.status || (urEd?.pdfUrl ? "PUBLISHED" : "DRAFT"),
      editionPdfUrl_en: enEd?.pdfUrl || "",
      editionCoverUrl_en: enEd?.coverUrl || "",
      editionTranslator_en: enEd?.translator || "",
      editionStatus_en: enEd?.status || (enEd?.pdfUrl ? "PUBLISHED" : "DRAFT"),
      editionPdfUrl_ar: arEd?.pdfUrl || "",
      editionCoverUrl_ar: arEd?.coverUrl || "",
      editionTranslator_ar: arEd?.translator || "",
      editionStatus_ar: arEd?.status || (arEd?.pdfUrl ? "PUBLISHED" : "DRAFT"),
    });
    setFormError("");
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleCoverSelect(file: File | null) {
    if (!file) return;
    if (!ALLOWED_COVER_TYPES.has(file.type)) {
      setFormError("Cover image must be PNG, JPG, WebP, AVIF, or GIF.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError("Cover image must be 10 MB or smaller.");
      return;
    }
    setFormError("");
    if (coverPreviewUrl && coverPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
  }

  function handleBookFileSelect(file: File | null) {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError("Book file must be 10 MB or smaller.");
      return;
    }
    setFormError("");
    setBookFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] || null;
    handleCoverSelect(file);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving || saveLockRef.current) return;
    setFormError("");

    if (!draft.titleEn.trim() && !draft.titleUr.trim() && !draft.titleAr.trim() && !bookFile) {
      setFormError("Please provide a book title (English, Urdu, or Arabic).");
      return;
    }

    const pagesNumber = Number(draft.pages || 1);
    if (!Number.isFinite(pagesNumber) || pagesNumber < 1) {
      setFormError("Pages must be a valid positive number.");
      return;
    }

    const isCustomCategory = draft.category === CUSTOM_BOOK_CATEGORY_VALUE;
    const categoryCheck = validateBookCategoryInput(
      isCustomCategory ? draft.customCategory : draft.category
    );
    if (!categoryCheck.ok) {
      setFormError(categoryCheck.message);
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);
    showToast("loading", isEditing ? "Updating book..." : "Saving book...");

    try {
      const formData = new FormData();
      if (draft.id) formData.set("id", draft.id);
      formData.set("slug", draft.slug.trim());
      formData.set("author", draft.author.trim());
      formData.set("language", draft.language.trim());
      formData.set("category", categoryCheck.value);
      formData.set("format", draft.format.trim() || "PDF Guide");
      formData.set("pages", String(Math.round(pagesNumber)));
      formData.set("status", draft.status);
      formData.set("fileUrl", draft.fileUrl.trim());
      formData.set("coverUrl", draft.coverUrl.trim());

      formData.set("title", draft.titleEn.trim());
      formData.set("titleUrdu", draft.titleUr.trim());
      formData.set("titleArabic", draft.titleAr.trim());

      formData.set("summary", draft.summaryEn.trim());
      formData.set("summaryUrdu", draft.summaryUr.trim());
      formData.set("summaryArabic", draft.summaryAr.trim());

      formData.set("featuredNote", draft.featuredNoteEn.trim());
      formData.set("featuredNoteUrdu", draft.featuredNoteUr.trim());
      formData.set("featuredNoteArabic", draft.featuredNoteAr.trim());

      if (coverFile) formData.set("coverFile", coverFile);
      if (bookFile) formData.set("bookFile", bookFile);

      for (const lc of ["ur", "en", "ar"] as LangTab[]) {
        const pdfUrlVal = draft[`editionPdfUrl_${lc}`];
        const coverUrlVal = draft[`editionCoverUrl_${lc}`];
        const translatorVal = draft[`editionTranslator_${lc}`];
        const statusVal = draft[`editionStatus_${lc}`];
        const pdfFileVal = editionPdfFiles[lc];
        const coverFileVal = editionCoverFiles[lc];
        if (pdfUrlVal) formData.set(`editionPdfUrl_${lc}`, pdfUrlVal);
        if (coverUrlVal) formData.set(`editionCoverUrl_${lc}`, coverUrlVal);
        if (translatorVal) formData.set(`editionTranslator_${lc}`, translatorVal);
        formData.set(`editionStatus_${lc}`, statusVal);
        if (pdfFileVal) formData.set(`editionPdf_${lc}`, pdfFileVal);
        if (coverFileVal) formData.set(`editionCover_${lc}`, coverFileVal);
      }

      const res = await saveAction(formData);
      if (!res.ok) {
        setFormError(res.message);
        showToast("error", res.message);
        return;
      }

      if (res.books) setItems(res.books);
      resetDraft();
      showToast(res.kind, res.message);
      router.refresh();
    } catch {
      const msg = "Unable to save book. Please try again.";
      setFormError(msg);
      showToast("error", msg);
    } finally {
      setIsSaving(false);
      saveLockRef.current = false;
    }
  }

  async function handleToggleStatus(book: AdminBookRecord) {
    if (busyId || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyId(book.id);
    const nextStatus = book.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    showToast("loading", nextStatus === "PUBLISHED" ? "Publishing book..." : "Moving to draft...");

    try {
      const fd = new FormData();
      fd.set("id", book.id);
      fd.set("status", nextStatus);
      const res = await toggleAction(fd);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.books) setItems(res.books);
      showToast(res.kind, res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to update book status.");
    } finally {
      setBusyId(null);
      actionLockRef.current = false;
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || isDeleting || deleteLockRef.current) return;
    deleteLockRef.current = true;
    setIsDeleting(true);
    showToast("loading", "Deleting book...");

    try {
      const fd = new FormData();
      fd.set("id", pendingDelete.id);
      const res = await deleteAction(fd);
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.books) {
        setItems(res.books);
      } else {
        setItems((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      }
      if (draft.id === pendingDelete.id) resetDraft();
      setPendingDelete(null);
      showToast("success", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to delete book. Please try again.");
    } finally {
      setIsDeleting(false);
      deleteLockRef.current = false;
    }
  }

  return (
    <div className={styles.workspace} ref={formTopRef}>
      <div className={styles.toolbar}>
        <div className={styles.statsRow}>
          <span className={styles.metricBadge}>
            <span className={styles.metricDotActive} aria-hidden="true" />
            {publishedCount} Published
          </span>
          <span className={styles.metricBadge}>
            <span className={styles.metricDotMuted} aria-hidden="true" />
            {draftCount} Drafts
          </span>
        </div>

        <button type="button" onClick={resetDraft} className={styles.primaryBtn}>
          <Plus size={15} aria-hidden="true" />
          Add Book
        </button>
      </div>

      <div className={styles.grid}>
        <article className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>{isEditing ? "Edit Book" : "Add Book"}</h2>
              <p>
                Manage verified Islamic books, covers, PDF downloads, and multilingual metadata.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            {formError ? (
              <div className={styles.formAlert} role="alert">
                {formError}
              </div>
            ) : null}

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Author / Compiler</span>
                <input
                  name="author"
                  className={styles.input}
                  value={draft.author}
                  onChange={(e) => setDraft((p) => ({ ...p, author: e.target.value }))}
                  placeholder="e.g. Shaykh Abu Ibrahim"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Primary Language</span>
                <select
                  name="language"
                  className={styles.select}
                  value={draft.language}
                  onChange={(e) => setDraft((p) => ({ ...p, language: e.target.value }))}
                >
                  <option value="English">English</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Arabic">Arabic</option>
                  <option value="Bilingual">Bilingual</option>
                </select>
              </label>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Category</span>
                <select
                  name="category"
                  className={styles.select}
                  value={draft.category}
                  onChange={(e) => {
                    const nextCategory = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      category: nextCategory,
                      customCategory:
                        nextCategory === CUSTOM_BOOK_CATEGORY_VALUE ? p.customCategory : "",
                    }));
                  }}
                >
                  {PREDEFINED_BOOK_CATEGORIES.map((categoryOption) => (
                    <option key={categoryOption} value={categoryOption}>
                      {categoryOption}
                    </option>
                  ))}
                  <option value={CUSTOM_BOOK_CATEGORY_VALUE}>Custom</option>
                </select>
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Publication Status</span>
                <select
                  name="status"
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
            </div>

            {draft.category === CUSTOM_BOOK_CATEGORY_VALUE ? (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Custom Category *</span>
                <input
                  name="customCategory"
                  className={styles.input}
                  value={draft.customCategory}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, customCategory: e.target.value }))
                  }
                  placeholder="e.g., Hadith, Tafseer, Seerah"
                  maxLength={BOOK_CATEGORY_MAX_LENGTH}
                  required
                />
                <span className={styles.hint}>
                  Enter a concise category name (2–{BOOK_CATEGORY_MAX_LENGTH} characters).
                </span>
              </label>
            ) : null}

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Format</span>
                <input
                  name="format"
                  className={styles.input}
                  value={draft.format}
                  onChange={(e) => setDraft((p) => ({ ...p, format: e.target.value }))}
                  placeholder="PDF Guide"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Pages</span>
                <input
                  name="pages"
                  type="number"
                  min={1}
                  className={styles.input}
                  value={draft.pages}
                  onChange={(e) => setDraft((p) => ({ ...p, pages: e.target.value }))}
                />
              </label>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Slug (optional)</span>
              <input
                name="slug"
                className={styles.input}
                value={draft.slug}
                onChange={(e) => setDraft((p) => ({ ...p, slug: e.target.value }))}
                placeholder="Auto-generated from title if empty"
              />
            </label>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>Cover Image (Drag & drop or browse)</span>
              <div
                className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <div className={styles.previewBox}>
                  {activePreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activePreview}
                      alt="Book cover preview"
                      className={styles.previewImg}
                    />
                  ) : (
                    <ImageIcon size={20} aria-hidden="true" />
                  )}
                </div>
                <div className={styles.dropContent}>
                  <strong>{coverFile ? coverFile.name : "Upload book cover image"}</strong>
                  <span>PNG, JPG, WebP or AVIF up to 10 MB.</span>
                  <div className={styles.formActions}>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => coverInputRef.current?.click()}
                    >
                      <Upload size={14} aria-hidden="true" />
                      Choose Cover
                    </button>
                    {coverFile || draft.coverUrl ? (
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={() => {
                          if (coverPreviewUrl && coverPreviewUrl.startsWith("blob:")) {
                            URL.revokeObjectURL(coverPreviewUrl);
                          }
                          setCoverFile(null);
                          setCoverPreviewUrl("");
                          setDraft((p) => ({ ...p, coverUrl: "" }));
                          if (coverInputRef.current) coverInputRef.current.value = "";
                        }}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
                  hidden
                  onChange={(e) => handleCoverSelect(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Cover Image URL (optional)</span>
                <input
                  name="coverUrl"
                  type="url"
                  className={styles.input}
                  value={draft.coverUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, coverUrl: e.target.value }))}
                  placeholder="https://.../cover.webp"
                  autoComplete="off"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Book File URL (PDF / Document)</span>
                <input
                  name="fileUrl"
                  type="url"
                  className={styles.input}
                  value={draft.fileUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, fileUrl: e.target.value }))}
                  placeholder="https://.../book.pdf"
                  autoComplete="off"
                />
              </label>
            </div>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>Upload Book File (PDF / DOCX / EPUB)</span>
              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => bookFileInputRef.current?.click()}
                >
                  <FileText size={14} aria-hidden="true" />
                  {bookFile ? bookFile.name : "Choose Book File"}
                </button>
                {bookFile ? (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => {
                      setBookFile(null);
                      if (bookFileInputRef.current) bookFileInputRef.current.value = "";
                    }}
                  >
                    Clear file
                  </button>
                ) : null}
                <input
                  ref={bookFileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.epub"
                  hidden
                  onChange={(e) => handleBookFileSelect(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <div className={styles.tabs} role="tablist" aria-label="Book translations">
              {(["en", "ur", "ar"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={langTab === tab}
                  onClick={() => setLangTab(tab)}
                  className={langTab === tab ? styles.tabActive : styles.tab}
                >
                  {tab === "en" ? "English" : tab === "ur" ? "Urdu" : "Arabic"}
                </button>
              ))}
            </div>

            <div className={langTab === "en" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (English)</span>
                <input
                  name="title"
                  className={styles.input}
                  value={draft.titleEn}
                  onChange={(e) => setDraft((p) => ({ ...p, titleEn: e.target.value }))}
                  placeholder="Book title in English..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Summary (English)</span>
                <textarea
                  name="summary"
                  rows={3}
                  className={styles.textarea}
                  value={draft.summaryEn}
                  onChange={(e) => setDraft((p) => ({ ...p, summaryEn: e.target.value }))}
                  placeholder="Concise description of the book..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Featured Note (English)</span>
                <input
                  name="featuredNote"
                  className={styles.input}
                  value={draft.featuredNoteEn}
                  onChange={(e) => setDraft((p) => ({ ...p, featuredNoteEn: e.target.value }))}
                  placeholder="e.g. Recommended for beginner students"
                />
              </label>
              <div className={styles.gridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>English Edition PDF</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className={styles.input}
                    onChange={(e) =>
                      setEditionPdfFiles((p) => ({ ...p, en: e.target.files?.[0] || null }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>English Edition Status</span>
                  <select
                    className={styles.select}
                    value={draft.editionStatus_en}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        editionStatus_en: e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                      }))
                    }
                  >
                    <option value="DRAFT">Draft (Not Uploaded / Hidden)</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </label>
              </div>
              <div className={styles.gridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>English Translator (optional)</span>
                  <input
                    className={styles.input}
                    value={draft.editionTranslator_en}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, editionTranslator_en: e.target.value }))
                    }
                    placeholder="Translator name"
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>English Cover Override (optional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className={styles.input}
                    onChange={(e) =>
                      setEditionCoverFiles((p) => ({ ...p, en: e.target.files?.[0] || null }))
                    }
                  />
                </label>
              </div>
            </div>

            <div className={langTab === "ur" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (Urdu)</span>
                <input
                  name="titleUrdu"
                  lang="ur"
                  dir="rtl"
                  className={`${styles.input} ${styles.rtlInput}`}
                  value={draft.titleUr}
                  onChange={(e) => setDraft((p) => ({ ...p, titleUr: e.target.value }))}
                  placeholder="کتاب کا اردو عنوان..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Summary (Urdu)</span>
                <textarea
                  name="summaryUrdu"
                  lang="ur"
                  dir="rtl"
                  rows={3}
                  className={`${styles.textarea} ${styles.rtlInput}`}
                  value={draft.summaryUr}
                  onChange={(e) => setDraft((p) => ({ ...p, summaryUr: e.target.value }))}
                  placeholder="کتاب کا مختصر تعارف..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Featured Note (Urdu)</span>
                <input
                  name="featuredNoteUrdu"
                  lang="ur"
                  dir="rtl"
                  className={`${styles.input} ${styles.rtlInput}`}
                  value={draft.featuredNoteUr}
                  onChange={(e) => setDraft((p) => ({ ...p, featuredNoteUr: e.target.value }))}
                  placeholder="طلبہ کے لیے مختصر نوٹ..."
                />
              </label>
              <div className={styles.gridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Urdu Edition PDF</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className={styles.input}
                    onChange={(e) =>
                      setEditionPdfFiles((p) => ({ ...p, ur: e.target.files?.[0] || null }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Urdu Edition Status</span>
                  <select
                    className={styles.select}
                    value={draft.editionStatus_ur}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        editionStatus_ur: e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                      }))
                    }
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Urdu Cover Override (optional)</span>
                <input
                  type="file"
                  accept="image/*"
                  className={styles.input}
                  onChange={(e) =>
                    setEditionCoverFiles((p) => ({ ...p, ur: e.target.files?.[0] || null }))
                  }
                />
              </label>
            </div>

            <div className={langTab === "ar" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (Arabic)</span>
                <input
                  name="titleArabic"
                  lang="ar"
                  dir="rtl"
                  className={`${styles.input} ${styles.arabicField}`}
                  value={draft.titleAr}
                  onChange={(e) => setDraft((p) => ({ ...p, titleAr: e.target.value }))}
                  placeholder="عنوان الكتاب بالعربية..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Summary (Arabic)</span>
                <textarea
                  name="summaryArabic"
                  lang="ar"
                  dir="rtl"
                  rows={3}
                  className={`${styles.textarea} ${styles.arabicField}`}
                  value={draft.summaryAr}
                  onChange={(e) => setDraft((p) => ({ ...p, summaryAr: e.target.value }))}
                  placeholder="نبذة مختصرة عن الكتاب..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Featured Note (Arabic)</span>
                <input
                  name="featuredNoteArabic"
                  lang="ar"
                  dir="rtl"
                  className={`${styles.input} ${styles.arabicField}`}
                  value={draft.featuredNoteAr}
                  onChange={(e) => setDraft((p) => ({ ...p, featuredNoteAr: e.target.value }))}
                  placeholder="ملاحظة مميزة..."
                />
              </label>
              <div className={styles.gridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Arabic Edition PDF</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className={styles.input}
                    onChange={(e) =>
                      setEditionPdfFiles((p) => ({ ...p, ar: e.target.files?.[0] || null }))
                    }
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Arabic Edition Status</span>
                  <select
                    className={styles.select}
                    value={draft.editionStatus_ar}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        editionStatus_ar: e.target.value as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                      }))
                    }
                  >
                    <option value="DRAFT">Draft (Not Uploaded / Hidden)</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </label>
              </div>
              <div className={styles.gridTwo}>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Arabic Translator (optional)</span>
                  <input
                    className={styles.input}
                    value={draft.editionTranslator_ar}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, editionTranslator_ar: e.target.value }))
                    }
                    placeholder="اسم المترجم"
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Arabic Cover Override (optional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className={styles.input}
                    onChange={(e) =>
                      setEditionCoverFiles((p) => ({ ...p, ar: e.target.files?.[0] || null }))
                    }
                  />
                </label>
              </div>
            </div>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
                {isSaving ? "Saving..." : isEditing ? "Update Book" : "Save Book"}
              </button>
              {isEditing ? (
                <button type="button" onClick={resetDraft} className={styles.secondaryBtn}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </article>

        <article className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>
                Books Library ({filteredItems.length}
                {hasFilters ? ` / ${items.length}` : ""})
              </h2>
              <p>Published and draft books stored permanently in PostgreSQL.</p>
            </div>
          </div>

          <div className={styles.filterBar} aria-label="Filter books">
            <div className={styles.searchWrap}>
              <Search size={14} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="search"
                className={styles.searchInput}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search book title, author, or summary..."
                aria-label="Search books"
              />
            </div>

            <select
              className={styles.select}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter books by category"
            >
              <option value="ALL">All categories</option>
              {mergeBookCategoryOptions(
                PREDEFINED_BOOK_CATEGORIES,
                items.map((book) => book.category)
              ).map((categoryOption) => (
                <option key={categoryOption} value={categoryOption}>
                  {categoryOption}
                </option>
              ))}
            </select>

            <select
              className={styles.select}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter books by status"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              className={styles.select}
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              aria-label="Filter books by language"
            >
              <option value="ALL">All languages</option>
              {availableLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>

            {hasFilters ? (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("ALL");
                  setStatusFilter("ALL");
                  setLanguageFilter("ALL");
                }}
              >
                Clear
              </button>
            ) : null}
          </div>

          {filteredItems.length ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Book</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((book) => {
                    const busy = busyId === book.id || isDeleting;
                    return (
                      <tr key={book.id}>
                        <td>
                          <div className={styles.bookCell}>
                            {book.coverUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={book.coverUrl}
                                alt=""
                                className={styles.bookThumb}
                              />
                            ) : (
                              <span className={styles.bookThumbPlaceholder} aria-hidden="true">
                                <BookOpen size={16} />
                              </span>
                            )}
                            <div style={{ minWidth: 0 }}>
                              <span className={styles.slideTitle}>{book.title}</span>
                              <span className={styles.slideSub}>
                                {[book.author, book.language, book.format, `${book.pages} pages`]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={styles.pillCategory}>{book.category}</span>
                        </td>
                        <td>
                          <span
                            className={
                              book.status === "PUBLISHED" ? styles.pillActive : styles.pillMuted
                            }
                          >
                            {book.status}
                          </span>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={busy}
                              onClick={() => startEdit(book)}
                            >
                              <Edit3 size={13} aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={busy}
                              onClick={() => handleToggleStatus(book)}
                            >
                              <Power size={13} aria-hidden="true" />
                              {book.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                            </button>
                            <button
                              type="button"
                              className={styles.dangerBtn}
                              disabled={busy}
                              onClick={() => setPendingDelete(book)}
                              aria-label="Delete book"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.empty}>
              {hasFilters
                ? "No books match the current search or filters."
                : "No books added yet. Use the form on the left to add an authentic Islamic book or study guide."}
            </div>
          )}
        </article>
      </div>

      {pendingDelete ? (
        <div
          className={styles.modalBackdrop}
          onClick={() => {
            if (!isDeleting) setPendingDelete(null);
          }}
        >
          <div
            className={styles.modalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-book-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 id="delete-book-title" className={styles.modalTitle}>
                Delete this book?
              </h3>
              <p className={styles.modalDesc}>
                This action will permanently remove this book from the library.
              </p>
            </div>
            <div className={styles.modalPreview}>
              <strong>{pendingDelete.title}</strong>
              <span>
                {[pendingDelete.author, pendingDelete.category, pendingDelete.format]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
            </div>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.modalDangerBtn}
                disabled={isDeleting}
                onClick={confirmDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={14} className={styles.spin} aria-hidden="true" />
                    Deleting...
                  </>
                ) : (
                  "Delete Book"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          key={toast.id}
          className={`${styles.toast} ${
            toast.kind === "success"
              ? styles.toastSuccess
              : toast.kind === "error"
                ? styles.toastError
                : toast.kind === "info"
                  ? styles.toastInfo
                  : styles.toastLoading
          }`}
          role={toast.kind === "error" ? "alert" : "status"}
          aria-live={toast.kind === "error" ? "assertive" : "polite"}
        >
          <span className={styles.toastIcon} aria-hidden="true">
            {toast.kind === "success" ? (
              <CheckCircle2 size={16} />
            ) : toast.kind === "error" ? (
              <AlertCircle size={16} />
            ) : toast.kind === "info" ? (
              <Info size={16} />
            ) : (
              <Loader2 size={16} className={styles.spin} />
            )}
          </span>
          <span className={styles.toastMessage}>{toast.message}</span>
          {toast.kind !== "loading" ? (
            <button
              type="button"
              className={styles.toastClose}
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
