"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import styles from "./AuthForms.module.css";

type ResetPasswordFormProps = {
  token: string;
  locale: SiteLocale;
};

const copyByLocale = {
  en: {
    missingToken: "Reset token is missing. Please open the link from your email or paste your token.",
    shortPassword: "Password must be at least 8 characters.",
    passwordMismatch: "Passwords do not match.",
    failed: "Reset failed.",
    networkError: "Password reset could not be completed right now. Please try again.",
    resetToken: "Reset token",
    tokenPlaceholder: "Paste your reset token",
    newPassword: "New password",
    confirmPassword: "Confirm new password",
    passwordPlaceholder: "Minimum 8 characters",
    confirmPlaceholder: "Re-enter new password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    updating: "Updating password...",
    update: "Update Password",
    back: "Back to sign in",
  },
  ur: {
    missingToken: "ری سیٹ ٹوکن موجود نہیں۔ ای میل لنک کھولیں یا ٹوکن پیسٹ کریں۔",
    shortPassword: "پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔",
    passwordMismatch: "دونوں پاس ورڈ ایک جیسے نہیں ہیں۔",
    failed: "ری سیٹ مکمل نہیں ہو سکا۔",
    networkError: "پاس ورڈ ری سیٹ اس وقت مکمل نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
    resetToken: "ری سیٹ ٹوکن",
    tokenPlaceholder: "اپنا ری سیٹ ٹوکن پیسٹ کریں",
    newPassword: "نیا پاس ورڈ",
    confirmPassword: "نئے پاس ورڈ کی تصدیق",
    passwordPlaceholder: "کم از کم 8 حروف",
    confirmPlaceholder: "نیا پاس ورڈ دوبارہ لکھیں",
    showPassword: "پاس ورڈ دکھائیں",
    hidePassword: "پاس ورڈ چھپائیں",
    updating: "پاس ورڈ اپڈیٹ ہو رہا ہے...",
    update: "پاس ورڈ اپڈیٹ کریں",
    back: "لاگ اِن پر واپس جائیں",
  },
  ar: {
    missingToken: "رمز إعادة التعيين مفقود. يرجى فتح الرابط من بريدك أو لصق الرمز.",
    shortPassword: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    passwordMismatch: "كلمتا المرور غير متطابقتين.",
    failed: "فشلت إعادة التعيين.",
    networkError: "تعذر إكمال إعادة تعيين كلمة المرور الآن. حاول مرة أخرى.",
    resetToken: "رمز إعادة التعيين",
    tokenPlaceholder: "الصق رمز إعادة التعيين",
    newPassword: "كلمة المرور الجديدة",
    confirmPassword: "تأكيد كلمة المرور الجديدة",
    passwordPlaceholder: "8 أحرف على الأقل",
    confirmPlaceholder: "أعد إدخال كلمة المرور الجديدة",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    updating: "جارٍ تحديث كلمة المرور...",
    update: "تحديث كلمة المرور",
    back: "العودة إلى تسجيل الدخول",
  },
} as const;

export function ResetPasswordForm({ token, locale }: ResetPasswordFormProps) {
  const copy = copyByLocale[locale];
  const router = useRouter();
  const hasPrefilledToken = Boolean(token.trim());
  const [tokenInput, setTokenInput] = useState(token);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    const activeToken = tokenInput.trim();
    if (!activeToken) {
      setError(copy.missingToken);
      return;
    }

    if (password.length < 8) {
      setError(copy.shortPassword);
      return;
    }

    if (password !== confirmPassword) {
      setError(copy.passwordMismatch);
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token: activeToken,
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.message || copy.failed);
        return;
      }

      setMessage(data.message);
      redirectTimerRef.current = window.setTimeout(() => {
        router.push("/login");
      }, 900);
    } catch {
      setError(copy.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {!hasPrefilledToken ? (
        <div className={styles.field}>
          <label htmlFor="reset-token">{copy.resetToken}</label>
          <input
            id="reset-token"
            value={tokenInput}
            onChange={(event) => setTokenInput(event.target.value)}
            placeholder={copy.tokenPlaceholder}
            required
          />
        </div>
      ) : null}

      <div className={styles.field}>
        <label htmlFor="reset-password">{copy.newPassword}</label>
        <div className={styles.inputWrap}>
          <input
            id="reset-password"
            className={styles.inputWithAction}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={copy.passwordPlaceholder}
            required
          />
          <button
            type="button"
            className={styles.togglePassword}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? copy.hidePassword : copy.showPassword}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="reset-confirm-password">{copy.confirmPassword}</label>
        <div className={styles.inputWrap}>
          <input
            id="reset-confirm-password"
            className={styles.inputWithAction}
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder={copy.confirmPlaceholder}
            required
          />
          <button
            type="button"
            className={styles.togglePassword}
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={showConfirm ? copy.hidePassword : copy.showPassword}
            aria-pressed={showConfirm}
          >
            {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {message ? (
        <div className={styles.message} role="status" aria-live="polite">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className={styles.error} role="alert">
          {error}
        </div>
      ) : null}

      <Button type="submit" className={styles.submit} disabled={isLoading}>
        {isLoading ? copy.updating : copy.update}
      </Button>

      <div className={styles.footer}>
        <Link href="/login">{copy.back}</Link>
      </div>
    </form>
  );
}
