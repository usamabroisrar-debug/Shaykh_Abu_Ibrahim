"use client";

import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Info,
  Loader2,
  Plus,
  Power,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { DailySlideActionResult } from "@/app/(admin)/admin/actions";
import type { DailyGuidanceSlide, DailySlideCategory } from "@/services/slider/daily-slider.service";
import styles from "./DailySliderWorkspace.module.css";

type Props = {
  slides: DailyGuidanceSlide[];
  saveAction: (formData: FormData) => Promise<DailySlideActionResult>;
  deleteAction: (formData: FormData) => Promise<DailySlideActionResult>;
  toggleAction: (formData: FormData) => Promise<DailySlideActionResult>;
  reorderAction: (formData: FormData) => Promise<DailySlideActionResult>;
};

type LangTab = "en" | "ur" | "ar";

type ToastState = {
  id: number;
  kind: "success" | "error" | "info" | "loading";
  message: string;
  closing?: boolean;
};

function createEmptyDraft(nextOrder: number) {
  return {
    id: "",
    category: "hadith" as DailySlideCategory,
    order: nextOrder,
    titleEn: "",
    titleUr: "",
    titleAr: "",
    descriptionEn: "",
    descriptionUr: "",
    descriptionAr: "",
    readMoreUrl: "/courses",
    imageUrl: "/images/hero.webp",
    startsAt: "",
    endsAt: "",
    active: true,
  };
}

export function DailySliderWorkspace({
  slides,
  saveAction,
  deleteAction,
  toggleAction,
  reorderAction,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState<DailyGuidanceSlide[]>(slides);
  const [prevSlides, setPrevSlides] = useState<DailyGuidanceSlide[]>(slides);
  const [langTab, setLangTab] = useState<LangTab>("en");
  const [draft, setDraft] = useState(() => createEmptyDraft(slides.length + 1));
  const [previewSrc, setPreviewSrc] = useState<string>("/images/hero.webp");
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [busySlideId, setBusySlideId] = useState<string | null>(null);
  const [pendingDeleteSlide, setPendingDeleteSlide] = useState<DailyGuidanceSlide | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastFadeRef = useRef<number | null>(null);
  const submitLockRef = useRef(false);
  const actionLockRef = useRef(false);
  const deleteLockRef = useRef(false);

  if (slides !== prevSlides) {
    setPrevSlides(slides);
    setItems(slides);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (toastFadeRef.current) window.clearTimeout(toastFadeRef.current);
    };
  }, []);

  useEffect(() => {
    if (!pendingDeleteSlide || isDeleting) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPendingDeleteSlide(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingDeleteSlide, isDeleting]);

  function dismissToast() {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    if (toastFadeRef.current) window.clearTimeout(toastFadeRef.current);
    setToast((prev) => (prev ? { ...prev, closing: true } : null));
    toastFadeRef.current = window.setTimeout(() => {
      setToast(null);
    }, 200);
  }

  function showToast(kind: ToastState["kind"], message: string) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    if (toastFadeRef.current) window.clearTimeout(toastFadeRef.current);
    setToast({ id: Date.now(), kind, message, closing: false });
    if (kind !== "loading") {
      toastTimerRef.current = window.setTimeout(() => {
        dismissToast();
      }, 3500);
    }
  }

  const liveCount = items.filter((s) => s.active).length;
  const inactiveCount = items.length - liveCount;
  const isEditing = Boolean(draft.id);

  function resetToNew(nextCount = items.length + 1) {
    setDraft(createEmptyDraft(nextCount));
    setPreviewSrc("/images/hero.webp");
    setFormError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function startEdit(slide: DailyGuidanceSlide) {
    setDraft({
      id: slide.id,
      category: slide.category,
      order: slide.order,
      titleEn: slide.title.en || "",
      titleUr: slide.title.ur || "",
      titleAr: slide.title.ar || "",
      descriptionEn: slide.description.en || "",
      descriptionUr: slide.description.ur || "",
      descriptionAr: slide.description.ar || "",
      readMoreUrl: slide.readMoreUrl || "/courses",
      imageUrl: slide.imageUrl || "/images/hero.webp",
      startsAt: slide.startsAt || "",
      endsAt: slide.endsAt || "",
      active: slide.active,
    });
    setPreviewSrc(slide.imageUrl || "/images/hero.webp");
    setFormError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleFileSelected(file: File | null) {
    if (!file) return;
    const validTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setFormError("Please select a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError("Image must be smaller than 10 MB.");
      return;
    }
    setFormError("");
    setPreviewSrc(URL.createObjectURL(file));
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file || !fileInputRef.current) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInputRef.current.files = dt.files;
    handleFileSelected(file);
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || submitLockRef.current) return;
    setFormError("");
    if (!draft.titleEn.trim() && !draft.titleUr.trim() && !draft.titleAr.trim()) {
      setFormError("Please enter a slide title in at least one language (English, Urdu, or Arabic).");
      return;
    }
    if (!draft.readMoreUrl.trim()) {
      setFormError("Read More URL is required.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    submitLockRef.current = true;
    setIsSaving(true);
    try {
      const result = await saveAction(formData);
      if (result?.ok) {
        if (result.slides) {
          setItems(result.slides);
          resetToNew(result.slides.length + 1);
        } else {
          resetToNew();
        }
        showToast(result.kind, result.message);
        router.refresh();
      } else {
        const msg = result?.message || "Unable to save slide. Please try again.";
        setFormError(msg);
        showToast("error", msg);
      }
    } catch {
      const msg = "Unable to save slide. Please try again.";
      setFormError(msg);
      showToast("error", msg);
    } finally {
      submitLockRef.current = false;
      setIsSaving(false);
    }
  }

  async function handleReorder(slideId: string, direction: "up" | "down") {
    if (busySlideId || isDeleting || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusySlideId(slideId);
    const fd = new FormData();
    fd.set("id", slideId);
    fd.set("direction", direction);
    try {
      const result = await reorderAction(fd);
      if (result?.ok) {
        if (result.slides) setItems(result.slides);
        showToast("info", result.message || "Slide updated successfully.");
        router.refresh();
      } else {
        showToast("error", result?.message || "Unable to update slide. Please try again.");
      }
    } catch {
      showToast("error", "Unable to update slide. Please try again.");
    } finally {
      actionLockRef.current = false;
      setBusySlideId(null);
    }
  }

  async function handleToggle(slide: DailyGuidanceSlide) {
    if (busySlideId || isDeleting || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusySlideId(slide.id);
    const fd = new FormData();
    fd.set("id", slide.id);
    fd.set("active", slide.active ? "false" : "true");
    try {
      const result = await toggleAction(fd);
      if (result?.ok) {
        if (result.slides) setItems(result.slides);
        showToast("info", result.message || "Slide updated successfully.");
        router.refresh();
      } else {
        showToast("error", result?.message || "Unable to update slide. Please try again.");
      }
    } catch {
      showToast("error", "Unable to update slide. Please try again.");
    } finally {
      actionLockRef.current = false;
      setBusySlideId(null);
    }
  }

  async function confirmDeleteSlide() {
    if (!pendingDeleteSlide || isDeleting || deleteLockRef.current) return;
    const target = pendingDeleteSlide;
    deleteLockRef.current = true;
    setIsDeleting(true);
    setBusySlideId(target.id);
    showToast("loading", "Deleting slide...");

    const fd = new FormData();
    fd.set("id", target.id);
    try {
      const result = await deleteAction(fd);
      if (result?.ok) {
        if (result.slides) {
          setItems(result.slides);
        } else {
          setItems((prev) => prev.filter((item) => item.id !== target.id));
        }
        if (draft.id === target.id) {
          resetToNew((result.slides?.length ?? Math.max(0, items.length - 1)) + 1);
        }
        setPendingDeleteSlide(null);
        showToast("success", "Slide deleted successfully.");
        router.refresh();
      } else {
        setPendingDeleteSlide(null);
        showToast("error", result?.message || "Unable to delete slide. Please try again.");
      }
    } catch {
      setPendingDeleteSlide(null);
      showToast("error", "Unable to delete slide. Please try again.");
    } finally {
      deleteLockRef.current = false;
      setIsDeleting(false);
      setBusySlideId(null);
    }
  }

  return (
    <div className={styles.workspace} ref={formTopRef}>
      <div className={styles.toolbar}>
        <div className={styles.statsRow}>
          <span className={styles.metricBadge}>
            <span className={styles.metricDotActive} />
            {liveCount} Live slides
          </span>
          <span className={styles.metricBadge}>
            <span className={styles.metricDotMuted} />
            {inactiveCount} Inactive / Draft
          </span>
        </div>
        <button type="button" onClick={() => resetToNew()} className={styles.primaryBtn}>
          <Plus size={15} aria-hidden="true" />
          Add Slide
        </button>
      </div>

      <div className={styles.grid}>
        <article className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>{isEditing ? "Edit Slide" : "Add Daily Guidance Slide"}</h2>
              <p>Multilingual guidance cards displayed on the public homepage slider.</p>
            </div>
            {isEditing ? (
              <button type="button" onClick={() => resetToNew()} className={styles.secondaryBtn}>
                Cancel Edit
              </button>
            ) : null}
          </div>

          <form onSubmit={handleFormSubmit} className={styles.form} noValidate>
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
                    setDraft((prev) => ({
                      ...prev,
                      category: e.target.value as DailySlideCategory,
                    }))
                  }
                >
                  <option value="hadith">Hadith of the Day</option>
                  <option value="fiqh">Islamic Fiqh</option>
                  <option value="arabic">Arabic Literature</option>
                  <option value="reminder">Daily Reminder</option>
                </select>
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Display Order</span>
                <input
                  name="order"
                  type="number"
                  min={1}
                  className={styles.input}
                  value={draft.order}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      order: Number(e.target.value) || 1,
                    }))
                  }
                />
              </label>
            </div>

            <div>
              <div className={styles.tabs} role="tablist" aria-label="Slide language">
                {(
                  [
                    { id: "en", label: "English" },
                    { id: "ur", label: "Urdu" },
                    { id: "ar", label: "Arabic" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={langTab === t.id}
                    className={langTab === t.id ? styles.tabActive : styles.tab}
                    onClick={() => setLangTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={langTab === "en" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (English)</span>
                <input
                  name="titleEn"
                  className={styles.input}
                  value={draft.titleEn}
                  onChange={(e) => setDraft((p) => ({ ...p, titleEn: e.target.value }))}
                  placeholder="Hadith of the Day: Seeking Knowledge"
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Description (English)</span>
                <textarea
                  name="descriptionEn"
                  className={styles.textarea}
                  rows={3}
                  value={draft.descriptionEn}
                  onChange={(e) => setDraft((p) => ({ ...p, descriptionEn: e.target.value }))}
                  placeholder="Short summary or guidance..."
                />
              </label>
            </div>

            <div className={langTab === "ur" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (Urdu)</span>
                <input
                  name="titleUr"
                  className={`${styles.input} ${styles.rtlInput}`}
                  value={draft.titleUr}
                  onChange={(e) => setDraft((p) => ({ ...p, titleUr: e.target.value }))}
                  placeholder="آج کی حدیث..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Description (Urdu)</span>
                <textarea
                  name="descriptionUr"
                  className={`${styles.textarea} ${styles.rtlInput}`}
                  rows={3}
                  value={draft.descriptionUr}
                  onChange={(e) => setDraft((p) => ({ ...p, descriptionUr: e.target.value }))}
                  placeholder="مختصر تفصیل..."
                />
              </label>
            </div>

            <div className={langTab === "ar" ? styles.form : styles.hiddenPanel}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Title (Arabic)</span>
                <input
                  name="titleAr"
                  className={`${styles.input} ${styles.rtlInput}`}
                  value={draft.titleAr}
                  onChange={(e) => setDraft((p) => ({ ...p, titleAr: e.target.value }))}
                  placeholder="حديث اليوم..."
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Description (Arabic)</span>
                <textarea
                  name="descriptionAr"
                  className={`${styles.textarea} ${styles.rtlInput}`}
                  rows={3}
                  value={draft.descriptionAr}
                  onChange={(e) => setDraft((p) => ({ ...p, descriptionAr: e.target.value }))}
                  placeholder="وصف مختصر..."
                />
              </label>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Read More URL</span>
                <input
                  name="readMoreUrl"
                  className={styles.input}
                  value={draft.readMoreUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, readMoreUrl: e.target.value }))}
                  required
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Image URL (optional)</span>
                <input
                  name="imageUrl"
                  className={styles.input}
                  value={draft.imageUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({ ...p, imageUrl: val }));
                    if (val.trim()) setPreviewSrc(val.trim());
                  }}
                />
              </label>
            </div>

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
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSrc || "/images/hero.webp"}
                  alt="Slide preview"
                  className={styles.previewImg}
                />
              </div>
              <div className={styles.dropContent}>
                <strong>
                  <UploadCloud size={14} style={{ display: "inline", marginRight: 6 }} />
                  Drag & drop image or browse
                </strong>
                <span>PNG, JPG, or WebP up to 10 MB</span>
                <input
                  ref={fileInputRef}
                  name="slideImageFile"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className={styles.fileInput}
                  onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Schedule Start (optional)</span>
                <input
                  name="startsAt"
                  type="date"
                  className={styles.input}
                  value={draft.startsAt}
                  onChange={(e) => setDraft((p) => ({ ...p, startsAt: e.target.value }))}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Schedule End (optional)</span>
                <input
                  name="endsAt"
                  type="date"
                  className={styles.input}
                  value={draft.endsAt}
                  onChange={(e) => setDraft((p) => ({ ...p, endsAt: e.target.value }))}
                />
              </label>
            </div>

            <label className={styles.checkboxRow}>
              <input
                name="active"
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((p) => ({ ...p, active: e.target.checked }))}
              />
              <span>Active on Homepage</span>
            </label>

            <div className={styles.formActions}>
              <button type="submit" className={styles.primaryBtn} disabled={isSaving}>
                {isSaving ? "Saving..." : isEditing ? "Update Slide" : "Save Slide"}
              </button>
              {isEditing ? (
                <button type="button" onClick={() => resetToNew()} className={styles.secondaryBtn}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </article>

        <article className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>Manage Slides ({items.length})</h2>
              <p>Reorder, edit, activate, or remove homepage guidance slides.</p>
            </div>
          </div>

          {items.length ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Slide</th>
                    <th>Category</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((slide, idx) => {
                    const isRowBusy = busySlideId === slide.id || isDeleting;
                    return (
                      <tr key={slide.id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={slide.imageUrl || "/images/hero.webp"}
                              alt={slide.title.en || slide.title.ur || "Slide thumbnail"}
                              className={styles.thumb}
                            />
                            <div>
                              <span className={styles.slideTitle}>
                                {slide.title.en || slide.title.ur || slide.title.ar}
                              </span>
                              <span className={styles.slideSub}>
                                {slide.description.en || slide.description.ur || slide.description.ar}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={styles.pillCategory}>{slide.category}</span>
                        </td>
                        <td>#{idx + 1}</td>
                        <td>
                          <span className={slide.active ? styles.pillActive : styles.pillMuted}>
                            {slide.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => startEdit(slide)}
                              disabled={isRowBusy}
                              title="Edit slide"
                            >
                              <Edit3 size={13} aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={idx === 0 || isRowBusy}
                              onClick={() => handleReorder(slide.id, "up")}
                              title="Move up"
                              aria-label="Move slide up"
                            >
                              <ArrowUp size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={idx === items.length - 1 || isRowBusy}
                              onClick={() => handleReorder(slide.id, "down")}
                              title="Move down"
                              aria-label="Move slide down"
                            >
                              <ArrowDown size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              disabled={isRowBusy}
                              onClick={() => handleToggle(slide)}
                              title={slide.active ? "Deactivate" : "Activate"}
                            >
                              <Power size={13} aria-hidden="true" />
                              {slide.active ? "Disable" : "Enable"}
                            </button>
                            <button
                              type="button"
                              className={styles.dangerBtn}
                              disabled={isRowBusy}
                              onClick={() => setPendingDeleteSlide(slide)}
                              title="Delete slide"
                              aria-label="Delete slide"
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
            <div className={styles.empty}>No daily guidance slides found. Add your first slide.</div>
          )}
        </article>
      </div>

      {pendingDeleteSlide ? (
        <div
          className={styles.modalBackdrop}
          onClick={() => {
            if (!isDeleting) setPendingDeleteSlide(null);
          }}
        >
          <div
            className={styles.modalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-slide-modal-title"
            aria-describedby="delete-slide-modal-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 id="delete-slide-modal-title" className={styles.modalTitle}>
                Delete this slide?
              </h3>
              <p id="delete-slide-modal-desc" className={styles.modalDesc}>
                This action will permanently remove this slide from the Daily Slider.
              </p>
            </div>
            <div className={styles.modalPreview}>
              <strong>
                {pendingDeleteSlide.title.en ||
                  pendingDeleteSlide.title.ur ||
                  pendingDeleteSlide.title.ar}
              </strong>
              <span>Category: {pendingDeleteSlide.category}</span>
            </div>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={isDeleting}
                onClick={() => setPendingDeleteSlide(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.modalDangerBtn}
                disabled={isDeleting}
                onClick={confirmDeleteSlide}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={14} className={styles.spin} aria-hidden="true" />
                    Deleting...
                  </>
                ) : (
                  "Delete Slide"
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
          } ${toast.closing ? styles.toastClosing : ""}`}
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
              onClick={dismissToast}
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
