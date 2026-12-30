"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { HomepageCmsActionResult } from "@/app/(admin)/admin/actions";
import type {
  HomepageCmsConfig,
  HomepageHighlightItem,
} from "@/services/settings/homepage-cms.service";
import styles from "./DailySliderWorkspace.module.css";

type CourseOption = {
  id: string;
  title: string;
  slug: string;
  status: string;
  featured: boolean;
};

type BookOption = {
  id: string;
  title: string;
  slug: string;
  status: string;
};

type Props = {
  initialPublished: HomepageCmsConfig;
  initialDraft: HomepageCmsConfig;
  initialHasDraft: boolean;
  initialHasPrevious: boolean;
  courses: CourseOption[];
  books: BookOption[];
  saveDraftAction: (configJson: string) => Promise<HomepageCmsActionResult>;
  publishAction: (configJson: string) => Promise<HomepageCmsActionResult>;
  discardDraftAction: () => Promise<HomepageCmsActionResult>;
  restorePreviousAction: () => Promise<HomepageCmsActionResult>;
  uploadAssetAction: (formData: FormData) => Promise<{ ok: boolean; url?: string; message: string }>;
};

type CmsTab = "sections" | "hero" | "highlights" | "featured" | "about" | "books";
type LangTab = "en" | "ur" | "ar";

function swap<T>(arr: T[], i: number, j: number): T[] {
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  const tmp = next[i];
  next[i] = next[j];
  next[j] = tmp;
  return next;
}

function getLocaleStr(val: unknown, lang: LangTab): string {
  if (!val) return "";
  if (typeof val === "string") return lang === "en" ? val : "";
  if (typeof val === "object" && !Array.isArray(val)) {
    const rec = val as Record<string, string | undefined>;
    return rec[lang] || "";
  }
  return "";
}

function setLocaleStr(
  val: unknown,
  lang: LangTab,
  nextText: string
): Record<string, string> {
  const base: Record<string, string> =
    val && typeof val === "object" && !Array.isArray(val)
      ? { ...(val as Record<string, string>) }
      : typeof val === "string"
        ? { en: val }
        : {};
  base[lang] = nextText;
  return base;
}

export function HomepageWorkspace({
  initialPublished,
  initialDraft,
  initialHasDraft,
  initialHasPrevious,
  courses,
  books,
  saveDraftAction,
  publishAction,
  discardDraftAction,
  restorePreviousAction,
  uploadAssetAction,
}: Props) {
  const router = useRouter();
  const [published, setPublished] = useState<HomepageCmsConfig>(initialPublished);
  const [config, setConfig] = useState<HomepageCmsConfig>(initialDraft);
  const [hasDraft, setHasDraft] = useState(initialHasDraft);
  const [hasPrevious, setHasPrevious] = useState(initialHasPrevious);

  const [activeTab, setActiveTab] = useState<CmsTab>("sections");
  const [langTab, setLangTab] = useState<LangTab>("en");
  const [showPreview, setShowPreview] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [heroPreviousImg, setHeroPreviousImg] = useState(initialDraft.hero.imageSrc);
  const [aboutPreviousImg, setAboutPreviousImg] = useState(initialDraft.about.portraitSrc);

  const [toast, setToast] = useState<{
    id: number;
    kind: "success" | "info" | "error" | "loading";
    message: string;
  } | null>(null);

  function showToast(kind: "success" | "info" | "error" | "loading", message: string) {
    const id = Date.now();
    setToast({ id, kind, message });
    if (kind !== "loading") {
      setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 3600);
    }
  }

  function normalizeOrder(sections: HomepageCmsConfig["sections"]) {
    return sections.map((s, idx) => ({ ...s, order: idx + 1 }));
  }

  async function handleSaveDraft() {
    if (isBusy) return;
    setIsBusy(true);
    showToast("loading", "Saving homepage draft...");
    try {
      const res = await saveDraftAction(JSON.stringify(config));
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.config) setConfig(res.config);
      setHasDraft(true);
      showToast("info", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to save draft.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handlePublish() {
    if (isBusy) return;
    setIsBusy(true);
    showToast("loading", "Publishing homepage changes...");
    try {
      const res = await publishAction(JSON.stringify(config));
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.config) {
        setPublished(res.config);
        setConfig(res.config);
      }
      setHasDraft(false);
      setHasPrevious(true);
      showToast("success", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to publish homepage.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDiscard() {
    if (isBusy) return;
    setIsBusy(true);
    showToast("loading", "Discarding unsaved changes...");
    try {
      const res = await discardDraftAction();
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      setConfig(published);
      setHasDraft(false);
      showToast("info", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to discard draft.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRestorePrevious() {
    if (isBusy) return;
    setIsBusy(true);
    showToast("loading", "Restoring previous published configuration...");
    try {
      const res = await restorePreviousAction();
      if (!res.ok) {
        showToast("error", res.message);
        return;
      }
      if (res.config) {
        setPublished(res.config);
        setConfig(res.config);
      }
      setHasDraft(false);
      showToast("success", res.message);
      router.refresh();
    } catch {
      showToast("error", "Unable to restore previous configuration.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleUploadImage(file: File | null, target: "hero" | "about") {
    if (!file) return;
    setIsBusy(true);
    showToast("loading", "Uploading image...");
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await uploadAssetAction(fd);
      if (!res.ok || !res.url) {
        showToast("error", res.message);
        return;
      }
      if (target === "hero") {
        setHeroPreviousImg(config.hero.imageSrc);
        setConfig((prev) => ({
          ...prev,
          hero: { ...prev.hero, imageSrc: res.url! },
        }));
      } else {
        setAboutPreviousImg(config.about.portraitSrc);
        setConfig((prev) => ({
          ...prev,
          about: { ...prev.about, portraitSrc: res.url! },
        }));
      }
      showToast("info", res.message);
    } catch {
      showToast("error", "Image upload failed.");
    } finally {
      setIsBusy(false);
    }
  }

  const publishedCourses = courses.filter((c) => c.status === "PUBLISHED");

  return (
    <div className={styles.workspace}>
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

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <span className={styles.eyebrow}>
              Homepage CMS {hasDraft ? "• Draft Pending" : "• Published"}
            </span>
            <h2>Homepage Management</h2>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={styles.ghostButton}
              onClick={() => setShowPreview((p) => !p)}
            >
              <Eye size={14} /> {showPreview ? "Hide Preview" : "Preview Changes"}
            </button>
            <button
              type="button"
              className={styles.ghostButton}
              disabled={isBusy}
              onClick={handleDiscard}
            >
              Discard Unsaved Changes
            </button>
            {hasPrevious ? (
              <button
                type="button"
                className={styles.ghostButton}
                disabled={isBusy}
                onClick={handleRestorePrevious}
              >
                <RotateCcw size={14} /> Restore Previous
              </button>
            ) : null}
            <button
              type="button"
              className={styles.secondaryAction}
              disabled={isBusy}
              onClick={handleSaveDraft}
            >
              Save Draft
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={isBusy}
              onClick={handlePublish}
            >
              Publish Changes
            </button>
          </div>
        </div>

        <div className={styles.langTabs} role="tablist" aria-label="Homepage CMS tabs">
          {(
            [
              ["sections", "Sections & Order"],
              ["hero", "Hero Section"],
              ["highlights", "Academy Highlights"],
              ["featured", "Featured Courses"],
              ["about", "About & Methodology"],
              ["books", "Books & Articles"],
            ] as Array<[CmsTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              className={`${styles.langTab} ${activeTab === key ? styles.langTabActive : ""}`}
              onClick={() => setActiveTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.langTabs} role="tablist" aria-label="CMS language">
          {(["en", "ur", "ar"] as LangTab[]).map((lang) => (
            <button
              key={lang}
              type="button"
              role="tab"
              aria-selected={langTab === lang}
              className={`${styles.langTab} ${langTab === lang ? styles.langTabActive : ""}`}
              onClick={() => setLangTab(lang)}
            >
              {lang === "en" ? "English" : lang === "ur" ? "Urdu" : "Arabic"}
            </button>
          ))}
        </div>

        {activeTab === "sections" ? (
          <div style={{ display: "grid", gap: "12px", marginTop: "14px" }}>
            {config.sections.map((sec, idx) => (
              <div
                key={sec.key}
                style={{
                  padding: "14px",
                  borderRadius: "12px",
                  border: "1px solid var(--border)",
                  background: "var(--surface-soft)",
                  display: "grid",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          sections: prev.sections.map((item, i) =>
                            i === idx ? { ...item, enabled: e.target.checked } : item
                          ),
                        }))
                      }
                      aria-label={`Enable ${sec.label}`}
                    />
                    <strong>
                      {idx + 1}. {sec.label}
                    </strong>
                    <span className={sec.enabled ? styles.pillActive : styles.pillMuted}>
                      {sec.enabled ? "Visible" : "Hidden"}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      className={styles.ghostButton}
                      disabled={idx === 0}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          sections: normalizeOrder(swap(prev.sections, idx, idx - 1)),
                        }))
                      }
                    >
                      <ArrowUp size={13} /> Move Up
                    </button>
                    <button
                      type="button"
                      className={styles.ghostButton}
                      disabled={idx === config.sections.length - 1}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          sections: normalizeOrder(swap(prev.sections, idx, idx + 1)),
                        }))
                      }
                    >
                      <ArrowDown size={13} /> Move Down
                    </button>
                  </div>
                </div>

                {sec.key === "featuredCourses" || sec.key === "books" || sec.key === "about" ? (
                  <div className={styles.split}>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>Section Heading ({langTab.toUpperCase()})</span>
                      <input
                        dir={langTab === "en" ? "ltr" : "rtl"}
                        className={styles.input}
                        value={getLocaleStr(sec.heading, langTab)}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            sections: prev.sections.map((item, i) =>
                              i === idx
                                ? { ...item, heading: setLocaleStr(item.heading, langTab, e.target.value) }
                                : item
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>CTA Label ({langTab.toUpperCase()})</span>
                      <input
                        dir={langTab === "en" ? "ltr" : "rtl"}
                        className={styles.input}
                        value={getLocaleStr(sec.ctaLabel, langTab)}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            sections: prev.sections.map((item, i) =>
                              i === idx
                                ? { ...item, ctaLabel: setLocaleStr(item.ctaLabel, langTab, e.target.value) }
                                : item
                            ),
                          }))
                        }
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === "hero" ? (
          <div className={styles.form} style={{ marginTop: "14px" }}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Hero Badge ({langTab.toUpperCase()})</span>
              <input
                dir={langTab === "en" ? "ltr" : "rtl"}
                className={styles.input}
                value={getLocaleStr(config.hero.badge, langTab)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    hero: {
                      ...prev.hero,
                      badge: setLocaleStr(prev.hero.badge, langTab, e.target.value),
                    },
                  }))
                }
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Hero Heading ({langTab.toUpperCase()})</span>
              <input
                dir={langTab === "en" ? "ltr" : "rtl"}
                className={styles.input}
                value={getLocaleStr(config.hero.title, langTab)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    hero: {
                      ...prev.hero,
                      title: setLocaleStr(prev.hero.title, langTab, e.target.value),
                    },
                  }))
                }
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Supporting Description ({langTab.toUpperCase()})</span>
              <textarea
                rows={3}
                dir={langTab === "en" ? "ltr" : "rtl"}
                className={styles.textarea}
                value={getLocaleStr(config.hero.description, langTab)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    hero: {
                      ...prev.hero,
                      description: setLocaleStr(prev.hero.description, langTab, e.target.value),
                    },
                  }))
                }
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Short Scholarly Intro ({langTab.toUpperCase()})</span>
              <input
                dir={langTab === "en" ? "ltr" : "rtl"}
                className={styles.input}
                value={getLocaleStr(config.hero.introNote, langTab)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    hero: {
                      ...prev.hero,
                      introNote: setLocaleStr(prev.hero.introNote, langTab, e.target.value),
                    },
                  }))
                }
              />
            </label>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Primary CTA Label ({langTab.toUpperCase()})</span>
                <input
                  dir={langTab === "en" ? "ltr" : "rtl"}
                  className={styles.input}
                  value={getLocaleStr(config.hero.primaryCtaLabel, langTab)}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        primaryCtaLabel: setLocaleStr(prev.hero.primaryCtaLabel, langTab, e.target.value),
                      },
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Primary CTA Destination</span>
                <input
                  className={styles.input}
                  value={config.hero.primaryCtaHref}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, primaryCtaHref: e.target.value },
                    }))
                  }
                />
              </label>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Secondary CTA Label ({langTab.toUpperCase()})</span>
                <input
                  dir={langTab === "en" ? "ltr" : "rtl"}
                  className={styles.input}
                  value={getLocaleStr(config.hero.secondaryCtaLabel, langTab)}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        secondaryCtaLabel: setLocaleStr(prev.hero.secondaryCtaLabel, langTab, e.target.value),
                      },
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Secondary CTA Destination</span>
                <input
                  className={styles.input}
                  value={config.hero.secondaryCtaHref}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, secondaryCtaHref: e.target.value },
                    }))
                  }
                />
              </label>
            </div>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Hero Image Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e.target.files?.[0] || null, "hero")}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Hero Image Position</span>
                <select
                  className={styles.select}
                  value={config.hero.imagePosition}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        imagePosition: e.target.value as "center" | "top" | "bottom",
                      },
                    }))
                  }
                >
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                </select>
              </label>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              {config.hero.imageSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={config.hero.imageSrc}
                  alt="Hero preview"
                  style={{ width: "120px", height: "80px", objectFit: "cover", borderRadius: "10px", border: "1px solid var(--border)" }}
                />
              ) : null}
              {config.hero.imageSrc !== heroPreviousImg ? (
                <button
                  type="button"
                  className={styles.ghostButton}
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, imageSrc: heroPreviousImg },
                    }))
                  }
                >
                  Cancel Replacement
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {activeTab === "highlights" ? (
          <div style={{ display: "grid", gap: "12px", marginTop: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Academy Highlights ({config.highlights.length})</strong>
              <button
                type="button"
                className={styles.secondaryAction}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    highlights: [
                      ...prev.highlights,
                      {
                        id: `hl-${Date.now().toString(36)}`,
                        title: { en: "New Highlight" },
                        description: { en: "Concise scholarly highlight description" },
                        icon: "scholar",
                        enabled: true,
                      },
                    ],
                  }))
                }
              >
                <Plus size={14} /> Add Highlight
              </button>
            </div>

            {config.highlights.map((hl, idx) => (
              <div
                key={hl.id}
                style={{
                  padding: "12px",
                  borderRadius: "12px",
                  border: "1px solid var(--border)",
                  background: "var(--surface-soft)",
                  display: "grid",
                  gap: "8px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      checked={hl.enabled}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          highlights: prev.highlights.map((item, i) =>
                            i === idx ? { ...item, enabled: e.target.checked } : item
                          ),
                        }))
                      }
                    />
                    <strong>Highlight {idx + 1}</strong>
                  </label>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      className={styles.ghostButton}
                      disabled={idx === 0}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          highlights: swap(prev.highlights, idx, idx - 1),
                        }))
                      }
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.ghostButton}
                      disabled={idx === config.highlights.length - 1}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          highlights: swap(prev.highlights, idx, idx + 1),
                        }))
                      }
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      className={styles.ghostButton}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          highlights: prev.highlights.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className={styles.split}>
                  <input
                    dir={langTab === "en" ? "ltr" : "rtl"}
                    className={styles.input}
                    value={getLocaleStr(hl.title, langTab)}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        highlights: prev.highlights.map((item, i) =>
                          i === idx
                            ? { ...item, title: setLocaleStr(item.title, langTab, e.target.value) }
                            : item
                        ),
                      }))
                    }
                    placeholder="Highlight title"
                  />
                  <select
                    className={styles.select}
                    value={hl.icon}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        highlights: prev.highlights.map((item, i) =>
                          i === idx
                            ? { ...item, icon: e.target.value as HomepageHighlightItem["icon"] }
                            : item
                        ),
                      }))
                    }
                  >
                    <option value="scholar">Scholar Book</option>
                    <option value="live">Live Users</option>
                    <option value="bilingual">Globe / Languages</option>
                    <option value="structured">Graduation Cap</option>
                    <option value="award">Award</option>
                    <option value="clock">Clock / Schedule</option>
                  </select>
                </div>

                <input
                  dir={langTab === "en" ? "ltr" : "rtl"}
                  className={styles.input}
                  value={getLocaleStr(hl.description, langTab)}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      highlights: prev.highlights.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              description: setLocaleStr(item.description, langTab, e.target.value),
                            }
                          : item
                      ),
                    }))
                  }
                  placeholder="Highlight description"
                />
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === "featured" ? (
          <div style={{ display: "grid", gap: "14px", marginTop: "14px" }}>
            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Max Featured Courses (Desktop)</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className={styles.input}
                  value={config.featuredCourses.maxDesktop}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      featuredCourses: {
                        ...prev.featuredCourses,
                        maxDesktop: Number(e.target.value) || 6,
                      },
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Max Featured Courses (Mobile)</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className={styles.input}
                  value={config.featuredCourses.maxMobile}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      featuredCourses: {
                        ...prev.featuredCourses,
                        maxMobile: Number(e.target.value) || 3,
                      },
                    }))
                  }
                />
              </label>
            </div>

            <div>
              <strong style={{ display: "block", marginBottom: "8px" }}>
                Homepage Featured Course Order ({config.featuredCourses.orderedCourseIds.length} selected)
              </strong>
              <p className={styles.hint}>
                Add published courses below to control their exact homepage order independently from the full Courses catalog.
              </p>

              <div style={{ display: "grid", gap: "8px", marginTop: "10px" }}>
                {config.featuredCourses.orderedCourseIds.map((courseId, idx) => {
                  const found = publishedCourses.find((c) => c.id === courseId);
                  if (!found) return null;
                  return (
                    <div
                      key={courseId}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: "1px solid var(--border)",
                        background: "var(--surface-soft)",
                      }}
                    >
                      <span>
                        <strong>{idx + 1}.</strong> {found.title}
                      </span>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          className={styles.ghostButton}
                          disabled={idx === 0}
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              featuredCourses: {
                                ...prev.featuredCourses,
                                orderedCourseIds: swap(prev.featuredCourses.orderedCourseIds, idx, idx - 1),
                              },
                            }))
                          }
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className={styles.ghostButton}
                          disabled={idx === config.featuredCourses.orderedCourseIds.length - 1}
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              featuredCourses: {
                                ...prev.featuredCourses,
                                orderedCourseIds: swap(prev.featuredCourses.orderedCourseIds, idx, idx + 1),
                              },
                            }))
                          }
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className={styles.ghostButton}
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              featuredCourses: {
                                ...prev.featuredCourses,
                                orderedCourseIds: prev.featuredCourses.orderedCourseIds.filter(
                                  (id) => id !== courseId
                                ),
                              },
                            }))
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ marginTop: "12px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {publishedCourses
                  .filter((c) => !config.featuredCourses.orderedCourseIds.includes(c.id))
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={styles.ghostButton}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          featuredCourses: {
                            ...prev.featuredCourses,
                            orderedCourseIds: [...prev.featuredCourses.orderedCourseIds, c.id],
                          },
                        }))
                      }
                    >
                      <Plus size={13} /> {c.title}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === "about" ? (
          <div className={styles.form} style={{ marginTop: "14px" }}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>About Heading ({langTab.toUpperCase()})</span>
              <input
                dir={langTab === "en" ? "ltr" : "rtl"}
                className={styles.input}
                value={getLocaleStr(config.about.heading, langTab)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    about: {
                      ...prev.about,
                      heading: setLocaleStr(prev.about.heading, langTab, e.target.value),
                    },
                  }))
                }
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>About Intro ({langTab.toUpperCase()})</span>
              <textarea
                rows={3}
                dir={langTab === "en" ? "ltr" : "rtl"}
                className={styles.textarea}
                value={getLocaleStr(config.about.intro, langTab)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    about: {
                      ...prev.about,
                      intro: setLocaleStr(prev.about.intro, langTab, e.target.value),
                    },
                  }))
                }
              />
            </label>

            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Portrait Image Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e.target.files?.[0] || null, "about")}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>CTA Destination</span>
                <input
                  className={styles.input}
                  value={config.about.ctaHref}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      about: { ...prev.about, ctaHref: e.target.value },
                    }))
                  }
                />
              </label>
            </div>

            {config.about.portraitSrc !== aboutPreviousImg ? (
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    about: { ...prev.about, portraitSrc: aboutPreviousImg },
                  }))
                }
              >
                Cancel Portrait Replacement
              </button>
            ) : null}

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px", display: "grid", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>Teaching Methodology Steps ({config.methodology.steps.length})</strong>
                <button
                  type="button"
                  className={styles.secondaryAction}
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      methodology: {
                        ...prev.methodology,
                        steps: [
                          ...prev.methodology.steps,
                          {
                            id: `step-${Date.now().toString(36)}`,
                            title: { en: "New Step" },
                            detail: { en: "Describe this teaching step." },
                          },
                        ],
                      },
                    }))
                  }
                >
                  <Plus size={14} /> Add Step
                </button>
              </div>

              {config.methodology.steps.map((step, idx) => (
                <div
                  key={step.id}
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                    background: "var(--surface-soft)",
                    display: "grid",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong>Step {idx + 1}</strong>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        disabled={idx === 0}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            methodology: {
                              ...prev.methodology,
                              steps: swap(prev.methodology.steps, idx, idx - 1),
                            },
                          }))
                        }
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        disabled={idx === config.methodology.steps.length - 1}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            methodology: {
                              ...prev.methodology,
                              steps: swap(prev.methodology.steps, idx, idx + 1),
                            },
                          }))
                        }
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            methodology: {
                              ...prev.methodology,
                              steps: prev.methodology.steps.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <input
                    dir={langTab === "en" ? "ltr" : "rtl"}
                    className={styles.input}
                    value={getLocaleStr(step.title, langTab)}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        methodology: {
                          ...prev.methodology,
                          steps: prev.methodology.steps.map((s, i) =>
                            i === idx ? { ...s, title: setLocaleStr(s.title, langTab, e.target.value) } : s
                          ),
                        },
                      }))
                    }
                  />
                  <input
                    dir={langTab === "en" ? "ltr" : "rtl"}
                    className={styles.input}
                    value={getLocaleStr(step.detail, langTab)}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        methodology: {
                          ...prev.methodology,
                          steps: prev.methodology.steps.map((s, i) =>
                            i === idx ? { ...s, detail: setLocaleStr(s.detail, langTab, e.target.value) } : s
                          ),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === "books" ? (
          <div className={styles.form} style={{ marginTop: "14px" }}>
            <div className={styles.split}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Max Books Displayed</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className={styles.input}
                  value={config.books.maxItems}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      books: { ...prev.books, maxItems: Number(e.target.value) || 3 },
                    }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Book Selection Mode</span>
                <select
                  className={styles.select}
                  value={config.books.mode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      books: { ...prev.books, mode: e.target.value as "latest" | "selected" },
                    }))
                  }
                >
                  <option value="latest">Latest Published Books</option>
                  <option value="selected">Manually Selected Books</option>
                </select>
              </label>
            </div>

            {config.books.mode === "selected" ? (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {books
                  .filter((b) => b.status === "PUBLISHED")
                  .map((b) => {
                    const selected = config.books.selectedBookIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={selected ? styles.primaryButton : styles.ghostButton}
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            books: {
                              ...prev.books,
                              selectedBookIds: selected
                                ? prev.books.selectedBookIds.filter((id) => id !== b.id)
                                : [...prev.books.selectedBookIds, b.id],
                            },
                          }))
                        }
                      >
                        {b.title}
                      </button>
                    );
                  })}
              </div>
            ) : null}

            <label className={styles.field}>
              <span className={styles.fieldLabel}>Max Articles Displayed</span>
              <input
                type="number"
                min={1}
                max={12}
                className={styles.input}
                value={config.articles.maxItems}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    articles: { ...prev.articles, maxItems: Number(e.target.value) || 3 },
                  }))
                }
              />
            </label>
          </div>
        ) : null}

        {showPreview ? (
          <div
            style={{
              marginTop: "16px",
              padding: "14px",
              borderRadius: "12px",
              border: "1px solid rgba(6, 78, 59, 0.25)",
              background: "var(--surface-soft)",
              display: "grid",
              gap: "8px",
            }}
          >
            <strong>Homepage Section Order Preview</strong>
            <ol style={{ margin: 0, paddingInlineStart: "20px", fontSize: "0.86rem" }}>
              {config.sections.map((s) => (
                <li key={s.key} style={{ opacity: s.enabled ? 1 : 0.45 }}>
                  {s.label} — {s.enabled ? "Visible" : "Hidden"}
                </li>
              ))}
            </ol>
            <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-light)" }}>
              Hero Title ({langTab.toUpperCase()}): {getLocaleStr(config.hero.title, langTab)}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
