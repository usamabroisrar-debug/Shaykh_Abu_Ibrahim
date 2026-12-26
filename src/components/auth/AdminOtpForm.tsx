"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ShieldCheck } from "lucide-react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import styles from "./AuthForms.module.css";

type AdminOtpFormProps = {
  locale: SiteLocale;
  nextPath?: string;
  initialMaskedEmail: string;
  initialExpiresAt: string;
  initialResendAvailableAt: string;
};

const copyByLocale = {
  en: {
    sentTo: "Verification code sent to",
    expiresIn: "Expires in",
    expired: "Expired",
    codeLabel: "Enter 6-digit verification code",
    verify: "Verify & Access Admin Panel",
    verifying: "Verifying code...",
    resend: "Resend OTP",
    resending: "Sending...",
    resendWait: "Resend available in",
    resentMsg: "A new verification code has been sent to your administrator email.",
    incomplete: "Please enter all 6 digits of your verification code.",
    networkError: "Unable to verify right now. Please check your connection and try again.",
    backToLogin: "Back to Sign In",
  },
  ur: {
    sentTo: "تصدیقی کوڈ بھیجا گیا:",
    expiresIn: "میعاد باقی:",
    expired: "میعاد ختم",
    codeLabel: "6 ہندسوں کا تصدیقی کوڈ درج کریں",
    verify: "تصدیق کریں اور ایڈمن پینل کھولیں",
    verifying: "تصدیق ہو رہی ہے...",
    resend: "کوڈ دوبارہ بھیجیں",
    resending: "بھیجا جا رہا ہے...",
    resendWait: "دوبارہ بھیجنے میں باقی وقت:",
    resentMsg: "آپ کے ایڈمن ای میل پر نیا تصدیقی کوڈ بھیج دیا گیا ہے۔",
    incomplete: "براہ کرم 6 ہندسوں کا مکمل کوڈ درج کریں۔",
    networkError: "اس وقت تصدیق ممکن نہیں۔ براہ کرم دوبارہ کوشش کریں۔",
    backToLogin: "واپس لاگ اِن پر جائیں",
  },
  ar: {
    sentTo: "تم إرسال رمز التحقق إلى",
    expiresIn: "ينتهي خلال",
    expired: "منتهي الصلاحية",
    codeLabel: "أدخل رمز التحقق المكون من 6 أرقام",
    verify: "تحقق وافتح لوحة الإدارة",
    verifying: "جارٍ التحقق...",
    resend: "إعادة إرسال الرمز",
    resending: "جارٍ الإرسال...",
    resendWait: "إعادة الإرسال متاحة خلال",
    resentMsg: "تم إرسال رمز تحقق جديد إلى بريد المسؤول.",
    incomplete: "يرجى إدخال الرمز المكون من 6 أرقام بالكامل.",
    networkError: "تعذر التحقق الآن. يرجى المحاولة مرة أخرى.",
    backToLogin: "العودة إلى تسجيل الدخول",
  },
} as const;

function formatSeconds(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AdminOtpForm({
  locale,
  nextPath,
  initialMaskedEmail,
  initialExpiresAt,
  initialResendAvailableAt,
}: AdminOtpFormProps) {
  const copy = copyByLocale[locale];
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [maskedEmail, setMaskedEmail] = useState(initialMaskedEmail);
  const [expiresAtMs, setExpiresAtMs] = useState(() => new Date(initialExpiresAt).getTime());
  const [resendAtMs, setResendAtMs] = useState(() => new Date(initialResendAvailableAt).getTime());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const submitLockRef = useRef(false);

  useEffect(() => {
    inputRefs.current[0]?.focus();
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const remainingExpirySec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const remainingResendSec = Math.max(0, Math.ceil((resendAtMs - nowMs) / 1000));
  const isExpired = remainingExpirySec <= 0;

  function handleDigitChange(index: number, rawValue: string) {
    const clean = rawValue.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < clean.length && index + i < 6; i += 1) {
        next[index + i] = clean[i];
      }
      setDigits(next);
      const focusIdx = Math.min(5, index + clean.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isVerifying || submitLockRef.current) return;
    setError("");
    setInfo("");

    const otp = digits.join("");
    if (otp.length !== 6) {
      setError(copy.incomplete);
      return;
    }

    submitLockRef.current = true;
    setIsVerifying(true);
    let navigating = false;

    try {
      const res = await fetch("/api/admin/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        exchangeToken?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.email || !data.exchangeToken) {
        setError(data.error || copy.networkError);
        return;
      }

      const authResult = await signIn("credentials", {
        email: data.email,
        otpExchangeToken: data.exchangeToken,
        redirect: false,
      });

      if (!authResult || authResult.error) {
        setError(copy.networkError);
        return;
      }

      const destination =
        nextPath && nextPath.startsWith("/admin") ? nextPath : "/admin";
      navigating = true;
      window.location.assign(destination);
    } catch {
      setError(copy.networkError);
    } finally {
      if (!navigating) {
        submitLockRef.current = false;
        setIsVerifying(false);
      }
    }
  }

  async function handleResend() {
    if (isResending || remainingResendSec > 0) return;
    setError("");
    setInfo("");
    setIsResending(true);

    try {
      const res = await fetch("/api/admin/otp/resend", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        maskedEmail?: string;
        expiresAt?: string;
        resendAvailableAt?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || copy.networkError);
        return;
      }

      if (data.maskedEmail) setMaskedEmail(data.maskedEmail);
      if (data.expiresAt) setExpiresAtMs(new Date(data.expiresAt).getTime());
      if (data.resendAvailableAt) setResendAtMs(new Date(data.resendAvailableAt).getTime());
      setDigits(["", "", "", "", "", ""]);
      setInfo(copy.resentMsg);
      inputRefs.current[0]?.focus();
    } catch {
      setError(copy.networkError);
    } finally {
      setIsResending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.otpMetaCard}>
        <span>
          <ShieldCheck
            size={15}
            style={{ verticalAlign: "text-bottom", marginInlineEnd: "6px", color: "var(--primary)" }}
            aria-hidden="true"
          />
          {copy.sentTo}
        </span>
        <strong>{maskedEmail}</strong>
        <span>
          {copy.expiresIn}{" "}
          <strong aria-live="polite">
            {isExpired ? copy.expired : formatSeconds(remainingExpirySec)}
          </strong>
        </span>
      </div>

      <div className={styles.field}>
        <label htmlFor="admin-otp-0">{copy.codeLabel}</label>
        <div className={styles.otpBoxes} role="group" aria-label={copy.codeLabel}>
          {digits.map((digit, index) => (
            <input
              key={index}
              id={`admin-otp-${index}`}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1}`}
              className={styles.otpDigit}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              disabled={isVerifying}
            />
          ))}
        </div>
      </div>

      {error ? (
        <div className={styles.error} role="alert">
          {error}
        </div>
      ) : null}

      {info ? (
        <div className={styles.otpSuccess} role="status">
          {info}
        </div>
      ) : null}

      <div className={styles.otpActions}>
        <button
          type="button"
          className={styles.otpResendBtn}
          disabled={isResending || remainingResendSec > 0}
          onClick={handleResend}
        >
          {isResending
            ? copy.resending
            : remainingResendSec > 0
              ? `${copy.resendWait} ${remainingResendSec}s`
              : copy.resend}
        </button>

        <Link href="/login" className={styles.inlineLink}>
          {copy.backToLogin}
        </Link>
      </div>

      <Button type="submit" disabled={isVerifying || isExpired}>
        {isVerifying ? copy.verifying : copy.verify}
      </Button>
    </form>
  );
}
