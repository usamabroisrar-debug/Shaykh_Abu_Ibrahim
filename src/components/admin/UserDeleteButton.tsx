"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Trash2, X } from "lucide-react";
import styles from "./UserDeleteButton.module.css";

type DeleteActionResult = {
  ok: boolean;
  message: string;
};

type Props = {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  deleteAction: (formData: FormData) => Promise<DeleteActionResult>;
};

export function UserDeleteButton({
  userId,
  userName,
  userEmail,
  userRole,
  deleteAction,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ kind: "loading" | "success" | "error"; message: string } | null>(
    null
  );
  const lockRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open || isDeleting) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isDeleting]);

  function showToast(kind: "loading" | "success" | "error", message: string) {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setToast({ kind, message });
    if (kind !== "loading") {
      timerRef.current = window.setTimeout(() => setToast(null), 3500);
    }
  }

  async function handleConfirmDelete() {
    if (isDeleting || lockRef.current) return;
    lockRef.current = true;
    setIsDeleting(true);
    showToast("loading", "Removing account...");

    const fd = new FormData();
    fd.set("userId", userId);

    try {
      const result = await deleteAction(fd);
      if (result?.ok) {
        setOpen(false);
        showToast("success", result.message || "Account removed successfully.");
        router.refresh();
      } else {
        setOpen(false);
        showToast("error", result?.message || "Unable to remove account. Please try again.");
      }
    } catch {
      setOpen(false);
      showToast("error", "Unable to remove account. Please try again.");
    } finally {
      lockRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.dangerBtn}
        onClick={() => setOpen(true)}
        disabled={isDeleting}
        title="Drop out and remove account"
      >
        <Trash2 size={13} aria-hidden="true" />
        Drop Out
      </button>

      {open ? (
        <div
          className={styles.modalBackdrop}
          onClick={() => {
            if (!isDeleting) setOpen(false);
          }}
        >
          <div
            className={styles.modalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`delete-user-title-${userId}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id={`delete-user-title-${userId}`} className={styles.modalTitle}>
              Drop out &amp; remove this account?
            </h3>
            <p className={styles.modalDesc}>
              This will permanently remove this {userRole.toLowerCase()} account and revoke academy
              access. Courses and issued certificates remain preserved.
            </p>
            <div className={styles.modalPreview}>
              <strong>{userName || "Unnamed account"}</strong>
              <span>{userEmail}</span>
            </div>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                disabled={isDeleting}
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirmDangerBtn}
                disabled={isDeleting}
                onClick={handleConfirmDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={14} className={styles.spin} aria-hidden="true" />
                    Removing...
                  </>
                ) : (
                  "Drop Out & Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`${styles.toast} ${
            toast.kind === "success"
              ? styles.toastSuccess
              : toast.kind === "error"
                ? styles.toastError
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
    </>
  );
}
