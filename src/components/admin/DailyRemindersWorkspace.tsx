"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Info,
  Loader2,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { DailyReminderActionResult } from "@/app/(admin)/admin/actions";
import type {
  DailyReminderCategory,
  DailyReminderRecord,
} from "@/services/reminder/daily-reminder.service";
import styles from "./DailySliderWorkspace.module.css";

type Props = {
  reminders: DailyReminderRecord[];
  saveAction: (formData: FormData) => Promise<DailyReminderActionResult>;
  toggleAction: (formData: FormData) => Promise<DailyReminderActionResult>;
  deleteAction: (formData: FormData) => Promise<DailyReminderActionResult>;
};

type LangTab = "en" | "ur" | "ar";

function createEmptyDraft() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: "",
    category: "HADITH" as DailyReminderCategory,
    title: "",
    titleUr: "",
    titleAr: "",
    shortDescription: "",
    shortDescriptionUr: "",
    shortDescriptionAr: "",
    arabicText: "",
    englishTranslation: "",
    urduTranslation: "",
    sourceReference: "",
    authenticityGrade: "",
    publishedDate: today,
    status: "DRAFT" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
  };
}

export function DailyRemindersWorkspace({
  reminders,
  saveAction,
  toggleAction,
  deleteAction,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState<DailyReminderRecord[]>(reminders);
  const [prevReminders, setPrevReminders] = useState<DailyReminderRecord[]>(reminders);
  const [langTab, setLangTab] = useState<LangTab>("en");
  const [draft, setDraft] = useState(createEmptyDraft);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DailyReminderRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | DailyReminderCategory>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED">("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [toast, setToast] = useState<{
    id: number;
    kind: "success" | "error" | "info" | "loading";
    message: string;
  } | null>(null);

  const formTopRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const saveLockRef = useRef(false);
  const actionLockRef = useRef(false);
  const deleteLockRef = useRef(false);

  if (reminders !== prevReminders) {
    setPrevReminders(reminders);
    setItems(reminders);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  function showToast(kind: "success" | "error" | "info" | "loading", message: string) {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setToast({ id: Date.now(), kind, message });
    if (kind !== "loading") {
      timerRef.current = window.setTimeout(() => setToast(null), 3500);
    }
  }

  const publishedCount = items.filter((r) => r.status === "PUBLISHED").length;
  const draftCount = items.filter((r) => r.status !== "PUBLISHED").length;
  const isEditing = Boolean(draft.id);
  const hasFilters = Boolean(
    searchQuery.trim() || categoryFilter !== "ALL" || statusFilter !== "ALL" || dateFilter
  );
  const filteredItems = items.filter((item) => {
    if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;
    if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
    if (dateFilter && item.publishedDate.slice(0, 10) !== dateFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      item.title,
      item.shortDescription,
      item.arabicText,
      item.englishTranslation,
      item.urduTranslation,
      item.sourceReference,
      item.authenticityGrade,
      item.localeContent?.title?.ur,
      item.localeContent?.title?.ar,
    ]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });

  function resetDraft() {
    setDraft(createEmptyDraft());
    setFormError("");
  }

  function startEdit(item: DailyReminderRecord) {
    setDraft({
      id: item.id,
      category: item.category,
      title: item.title,
      titleUr: item.localeContent?.title?.ur || "",
      titleAr: item.localeContent?.title?.ar || "",
      shortDescription: item.shortDescription || "",
      shortDescriptionUr: item.localeContent?.shortDescription?.ur || "",
      shortDescriptionAr: item.localeContent?.shortDescription?.ar || "",
      arabicText: item.arabicText || "",
      englishTranslation: item.englishTranslation || "",
      urduTranslation: item.urduTranslation || "",
      sourceReference: item.sourceReference || "",
      authenticityGrade: item.authenticityGrade || "",
      publishedDate: item.publishedDate.slice(0, 10),
      status: item.status,
    });
    setFormError("");
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving || saveLockRef.current) return;
    setFormError("");

    if (!draft.title.trim()) {
      setFormError("Reminder title is required.");
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);
    const fd = new FormData(e.currentTarget);

    try {
      const result = await saveAction(fd);
      if (result?.ok) {
        if (result.reminders) setItems(result.reminders);
        resetDraft();
        showToast(result.kind, result.message);
        router.refresh();
      } else {
        const msg = result?.message || "Unable to save reminder. Please try again.";
        setFormError(msg);
        showToast("error", msg);
      }
    } catch {
      const msg = "Unable to save reminder. Please try again.";
      setFormError(msg);
      showToast("error", msg);
    } finally {
      saveLockRef.current = false;
      setIsSaving(false);
    }
  }

  async function handleToggleStatus(item: DailyReminderRecord) {
    if (busyId || isDeleting || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyId(item.id);

    const fd = new FormData();
    fd.set("id", item.id);
    fd.set("status", item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED");

    try {
      const result = await toggleAction(fd);
      if (result?.ok) {
        if (result.reminders) setItems(result.reminders);
        showToast("info", result.message);
        router.refresh();
      } else {
        showToast("error", result?.message || "Unable to update reminder.");
      }
    } catch {
      showToast("error", "Unable to update reminder.");
    } finally {
      actionLockRef.current = false;
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || isDeleting || deleteLockRef.current) return;
    const target = pendingDelete;
    deleteLockRef.current = true;
    setIsDeleting(true);
    setBusyId(target.id);
    showToast("loading", "Deleting reminder...");

    const fd = new FormData();
    fd.set("id", target.id);

    try {
      const result = await deleteAction(fd);
      if (result?.ok) {
        if (result.reminders) setItems(result.reminders);
        if (draft.id === target.id) resetDraft();
        setPendingDelete(null);
        showToast("success", result.message);
        router.refresh();
      } else {
        setPendingDelete(null);
        showToast("error", result?.message || "Unable to delete reminder.");
      }
    } catch {
      setPendingDelete(null);
      showToast("error", "Unable to delete reminder.");
    } finally {
      deleteLockRef.current = false;
      setIsDeleting(false);
      setBusyId(null);
    }
  }

  return (
    <div className={styles.workspace} ref={formTopRef}>
      <div className={styles.toolbar}>
        <div className={styles.statsRow}>
          <span className={styles.metricBadge}>
            <span className={styles.metricDotActive} />
            {publishedCount} Published
          </span>
          <span className={styles.metricBadge}>
            <span className={styles.metricDotMuted} />
            {draftCount} Draft / Unpublished
          </span>
        </div>
        <button type="button" onClick={resetDraft} className={styles.primaryBtn}>
          <Plus size={15} aria-hidden="true" />
          New Reminder
        </button>
      </div>

      <div className={styles.grid}>
        <article className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>{isEditing ? "Edit Daily Reminder" : "Create Daily Reminder"}</h2>
              <p>
                Verified Quran, Hadith, Fiqh, Naseehah, or Quote entries preserved permanently in the
                archive.
              </p>
            </div>
            {isEditing ? (
              <button type="button" onClick={resetDraft} className={styles.secondaryBtn}>
                Cancel Edit
              </button>
            ) : null}
          </div>

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            {draft.id ? <input type="hidden" name="id" value={draft.id} /> : null}

            {formError ? (
              <div className={styles.validationError} role="alert">
                {formError}
              </div>
            ) : null}

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Category</span>
                <select
                  name="category"
                  className={styles.select}
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, category: e.target.value as DailyReminderCategory }))
                  }
                >
                  <option value="QURAN">Quran Ayah</option>
                  <option value="HADITH">Hadith of the Day</option>
                  <option value="FIQH">Fiqh Insight</option>
                  <option value="NASEEHAH">Islamic Naseehah</option>
                  <option value="QUOTE">Islamic Quote</option>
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
                  <option value="DRAFT">Draft (Unpublished)</option>
                  <option value="PUBLISHED">Published (Live)</option>
                </select>
              </label>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Publication Date</span>
                <input
                  name="publishedDate"
                  type="date"
                  className={styles.input}
                  value={draft.publishedDate}
                  onChange={(e) => setDraft((p) => ({ ...p, publishedDate: e.target.value }))}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Source Reference</span>
                <input
                  name="sourceReference"
                  className={styles.input}
                  value={draft.sourceReference}
                  onChange={(e) => setDraft((p) => ({ ...p, sourceReference: e.target.value }))}
                  placeholder="e.g. Sahih al-Bukhari 1, Surah Al-Baqarah 2:286"
                />
              </label>
            </div>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Authenticity Grade (for Hadith)</span>
              <input
                name="authenticityGrade"
                className={styles.input}
                value={draft.authenticityGrade}
                onChange={(e) => setDraft((p) => ({ ...p, authenticityGrade: e.target.value }))}
                placeholder="e.g. Sahih (Bukhari & Muslim) — leave blank if not applicable"
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Arabic Text</span>
              <textarea
                name="arabicText"
                lang="ar"
                dir="rtl"
                rows={3}
                className={`${styles.textarea} ${styles.arabicField}`}
                value={draft.arabicText}
                onChange={(e) => setDraft((p) => ({ ...p, arabicText: e.target.value }))}
                placeholder="النص العربي..."
              />
            </label>

            <div className={styles.tabs} role="tablist" aria-label="Reminder translations">
              {(["en", "ur", "ar"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={langTab === tab}
                  className={`${styles.tabBtn} ${langTab === tab ? styles.tabActive : ""}`}
                  onClick={() => setLangTab(tab)}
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
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Reminder title..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Short Description (English)</span>
                <input
                  name="shortDescription"
                  className={styles.input}
                  value={draft.shortDescription}
                  onChange={(e) => setDraft((p) => ({ ...p, shortDescription: e.target.value }))}
                  placeholder="Brief context..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>English Translation</span>
                <textarea
                  name="englishTranslation"
                  rows={3}
                  className={styles.textarea}
                  value={draft.englishTranslation}
                  onChange={(e) => setDraft((p) => ({ ...p, englishTranslation: e.target.value }))}
                  placeholder="Verified English translation..."
                />
              </label>
            </div>

            <div className={langTab === "ur" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (Urdu)</span>
                <input
                  name="titleUr"
                  lang="ur"
                  dir="rtl"
                  className={`${styles.input} ${styles.rtlInput}`}
                  value={draft.titleUr}
                  onChange={(e) => setDraft((p) => ({ ...p, titleUr: e.target.value }))}
                  placeholder="اردو عنوان..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Short Description (Urdu)</span>
                <input
                  name="shortDescriptionUr"
                  lang="ur"
                  dir="rtl"
                  className={`${styles.input} ${styles.rtlInput}`}
                  value={draft.shortDescriptionUr}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, shortDescriptionUr: e.target.value }))
                  }
                  placeholder="مختصر وضاحت..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Urdu Translation</span>
                <textarea
                  name="urduTranslation"
                  lang="ur"
                  dir="rtl"
                  rows={3}
                  className={`${styles.textarea} ${styles.rtlInput}`}
                  value={draft.urduTranslation}
                  onChange={(e) => setDraft((p) => ({ ...p, urduTranslation: e.target.value }))}
                  placeholder="مستند اردو ترجمہ..."
                />
              </label>
            </div>

            <div className={langTab === "ar" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (Arabic)</span>
                <input
                  name="titleAr"
                  lang="ar"
                  dir="rtl"
                  className={`${styles.input} ${styles.arabicField}`}
                  value={draft.titleAr}
                  onChange={(e) => setDraft((p) => ({ ...p, titleAr: e.target.value }))}
                  placeholder="العنوان بالعربية..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Short Description (Arabic)</span>
                <textarea
                  name="shortDescriptionAr"
                  lang="ar"
                  dir="rtl"
                  rows={3}
                  className={`${styles.textarea} ${styles.arabicField}`}
                  value={draft.shortDescriptionAr}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, shortDescriptionAr: e.target.value }))
                  }
                  placeholder="وصف مختصر بالعربية..."
                />
              </label>
            </div>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
                {isSaving ? "Saving..." : isEditing ? "Update Reminder" : "Save Reminder"}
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
                Historical Archive ({filteredItems.length}
                {hasFilters ? ` / ${items.length}` : ""})
              </h2>
              <p>All published and draft reminders stored permanently in PostgreSQL.</p>
            </div>
          </div>

          <div className={styles.filterBar} aria-label="Filter reminders">
            <div className={styles.searchWrap}>
              <Search size={14} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="search"
                className={styles.searchInput}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, text, or reference..."
                aria-label="Search reminders"
              />
            </div>

            <select
              className={styles.select}
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as "ALL" | DailyReminderCategory)
              }
              aria-label="Filter by category"
            >
              <option value="ALL">All categories</option>
              <option value="QURAN">Quran Ayah</option>
              <option value="HADITH">Hadith</option>
              <option value="FIQH">Fiqh Insight</option>
              <option value="NASEEHAH">Naseehah</option>
              <option value="QUOTE">Islamic Quote</option>
            </select>

            <select
              className={styles.select}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED"
                )
              }
              aria-label="Filter by status"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <input
              type="date"
              className={styles.input}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by publication date"
            />

            {hasFilters ? (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("ALL");
                  setStatusFilter("ALL");
                  setDateFilter("");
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
                    <th>Reminder</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const busy = busyId === item.id || isDeleting;
                    return (
                      <tr key={item.id}>
                        <td>
                          <span className={styles.slideTitle}>{item.title}</span>
                          <span className={styles.slideSub}>
                            {item.sourceReference || item.shortDescription || "No reference"}
                          </span>
                        </td>
                        <td>
                          <span className={styles.pillCategory}>{item.category}</span>
                        </td>
                        <td>{item.publishedDate.slice(0, 10)}</td>
                        <td>
                          <span
                            className={
                              item.status === "PUBLISHED" ? styles.pillActive : styles.pillMuted
                            }
                          >
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={busy}
                              onClick={() => startEdit(item)}
                            >
                              <Edit3 size={13} aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={busy}
                              onClick={() => handleToggleStatus(item)}
                            >
                              <Power size={13} aria-hidden="true" />
                              {item.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                            </button>
                            <button
                              type="button"
                              className={styles.dangerBtn}
                              disabled={busy}
                              onClick={() => setPendingDelete(item)}
                              aria-label="Delete reminder"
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
                ? "No reminders match the current search or filters."
                : "No daily reminders created yet. Create a verified draft or published reminder."}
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
            aria-labelledby="delete-reminder-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 id="delete-reminder-title" className={styles.modalTitle}>
                Delete this reminder?
              </h3>
              <p className={styles.modalDesc}>
                This action will permanently remove this reminder from the archive.
              </p>
            </div>
            <div className={styles.modalPreview}>
              <strong>{pendingDelete.title}</strong>
              <span>
                {pendingDelete.category} • {pendingDelete.publishedDate.slice(0, 10)}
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
                  "Delete Reminder"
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
