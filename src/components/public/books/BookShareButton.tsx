"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Share2 } from "lucide-react";
import styles from "./BooksPage.module.css";

type BookShareButtonProps = {
  slug: string;
  title: string;
  author?: string | null;
};

function fallbackCopyText(text: string): boolean {
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

export function BookShareButton({ slug, title, author }: BookShareButtonProps) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  function showToast(message: string, markCopied = false) {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setToastMessage(message);
    setCopiedRecently(markCopied);
    timerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      setCopiedRecently(false);
      timerRef.current = null;
    }, 2400);
  }

  async function copyShareUrl(shareUrl: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast("Link copied!", true);
        return;
      } catch {
        // Fall through to execCommand fallback.
      }
    }

    if (fallbackCopyText(shareUrl)) {
      showToast("Link copied!", true);
      return;
    }

    showToast("Copy link from address bar", false);
  }

  async function handleShare(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://shaykhabuibrahim.com";
    const shareUrl = `${origin}/books/${slug}`;
    const trimmedAuthor = author?.trim();
    const shareText = trimmedAuthor
      ? `Read this book by ${trimmedAuthor}`
      : `Read ${title} on Shaykh Abu Ibrahim`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (
          typeof error === "object" &&
          error !== null &&
          "name" in error &&
          (error as { name?: string }).name === "AbortError"
        ) {
          return;
        }
        // Fall back to clipboard if Web Share failed for non-cancellation reasons.
      }
    }

    await copyShareUrl(shareUrl);
  }

  return (
    <>
      <button
        type="button"
        className={`${styles.shareButton} ${copiedRecently ? styles.shareButtonCopied : ""}`}
        onClick={handleShare}
        aria-label="Share book"
        title="Share"
      >
        {copiedRecently ? <Check size={16} strokeWidth={2.1} aria-hidden="true" /> : <Share2 size={16} strokeWidth={1.9} aria-hidden="true" />}
      </button>

      {toastMessage ? (
        <div className={styles.shareToast} role="status" aria-live="polite">
          <Check size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      ) : null}
    </>
  );
}
