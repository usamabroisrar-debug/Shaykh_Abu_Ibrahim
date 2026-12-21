"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Edit3, Plus, Power, Trash2, UploadCloud } from "lucide-react";
import type { DailyGuidanceSlide, DailySlideCategory } from "@/services/slider/daily-slider.service";
import styles from "./DailySliderWorkspace.module.css";

type Props = {
  slides: DailyGuidanceSlide[];
  saveAction: (formData: FormData) => Promise<void>;
  deleteAction: (formData: FormData) => Promise<void>;
  toggleAction: (formData: FormData) => Promise<void>;
  reorderAction: (formData: FormData) => Promise<void>;
};

type LangTab = "en" | "ur" | "ar";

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
  const [langTab, setLangTab] = useState<LangTab>("en");
  const [draft, setDraft] = useState(() => createEmptyDraft(slides.length + 1));
  const [previewSrc, setPreviewSrc] = useState<string>("/images/hero.webp");
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  const liveCount = slides.filter((s) => s.active).length;
  const inactiveCount = slides.length - liveCount;
  const isEditing = Boolean(draft.id);

  function resetToNew() {
    setDraft(createEmptyDraft(slides.length + 1));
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

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    setFormError("");
    if (!draft.titleEn.trim() && !draft.titleUr.trim() && !draft.titleAr.trim()) {
      event.preventDefault();
      setFormError("Please enter a slide title in at least one language (English, Urdu, or Arabic).");
      return;
    }
    if (!draft.readMoreUrl.trim()) {
      event.preventDefault();
      setFormError("Read More URL is required.");
      return;
    }
    setIsSaving(true);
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
        <button type="button" onClick={resetToNew} className={styles.primaryBtn}>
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
              <button type="button" onClick={resetToNew} className={styles.secondaryBtn}>
                Cancel Edit
              </button>
            ) : null}
          </div>

          <form action={saveAction} onSubmit={handleFormSubmit} className={styles.form} noValidate>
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
                <button type="button" onClick={resetToNew} className={styles.secondaryBtn}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </article>

        <article className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>Manage Slides ({slides.length})</h2>
              <p>Reorder, edit, activate, or remove homepage guidance slides.</p>
            </div>
          </div>

          {slides.length ? (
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
                  {slides.map((slide, idx) => (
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
                            title="Edit slide"
                          >
                            <Edit3 size={13} aria-hidden="true" />
                            Edit
                          </button>
                          <form action={reorderAction}>
                            <input type="hidden" name="id" value={slide.id} />
                            <input type="hidden" name="direction" value="up" />
                            <button
                              type="submit"
                              className={styles.iconBtn}
                              disabled={idx === 0}
                              title="Move up"
                              aria-label="Move slide up"
                            >
                              <ArrowUp size={13} aria-hidden="true" />
                            </button>
                          </form>
                          <form action={reorderAction}>
                            <input type="hidden" name="id" value={slide.id} />
                            <input type="hidden" name="direction" value="down" />
                            <button
                              type="submit"
                              className={styles.iconBtn}
                              disabled={idx === slides.length - 1}
                              title="Move down"
                              aria-label="Move slide down"
                            >
                              <ArrowDown size={13} aria-hidden="true" />
                            </button>
                          </form>
                          <form action={toggleAction}>
                            <input type="hidden" name="id" value={slide.id} />
                            <input
                              type="hidden"
                              name="active"
                              value={slide.active ? "false" : "true"}
                            />
                            <button
                              type="submit"
                              className={styles.iconBtn}
                              title={slide.active ? "Deactivate" : "Activate"}
                            >
                              <Power size={13} aria-hidden="true" />
                              {slide.active ? "Disable" : "Enable"}
                            </button>
                          </form>
                          <form
                            action={deleteAction}
                            onSubmit={(e) => {
                              if (!window.confirm("Delete this slide?")) {
                                e.preventDefault();
                              }
                            }}
                          >
                            <input type="hidden" name="id" value={slide.id} />
                            <button
                              type="submit"
                              className={styles.dangerBtn}
                              title="Delete slide"
                              aria-label="Delete slide"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.empty}>No daily guidance slides found. Add your first slide.</div>
          )}
        </article>
      </div>
    </div>
  );
}
