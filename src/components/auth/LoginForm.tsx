"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { getSession, signIn } from "next-auth/react";
import { Button } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import styles from "./AuthForms.module.css";

type LoginFormProps = {
  nextPath?: string;
  locale: SiteLocale;
};

const REMEMBER_EMAIL_KEY = "sai_remembered_email";

const copyByLocale = {
  en: {
    email: "Email address",
    emailPlaceholder: "you@example.com",
    password: "Password",
    passwordPlaceholder: "Enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    rememberMe: "Remember me",
    forgotPassword: "Forgot password?",
    submit: "Sign In",
    submitting: "Signing in...",
    noAccount: "New to Shaykh Abu Ibrahim?",
    createAccount: "Create an account",
    invalidEmail: "Please enter a valid email address.",
    shortPassword: "Password must be at least 8 characters.",
    invalidCredentials: "Incorrect email or password. Please try again.",
    networkError: "Unable to sign in right now. Please check your connection and try again.",
  },
  ur: {
    email: "ای میل ایڈریس",
    emailPlaceholder: "you@example.com",
    password: "پاس ورڈ",
    passwordPlaceholder: "اپنا پاس ورڈ درج کریں",
    showPassword: "پاس ورڈ دکھائیں",
    hidePassword: "پاس ورڈ چھپائیں",
    rememberMe: "مجھے یاد رکھیں",
    forgotPassword: "پاس ورڈ بھول گئے؟",
    submit: "لاگ اِن کریں",
    submitting: "لاگ اِن ہو رہا ہے...",
    noAccount: "کیا آپ نیا اکاؤنٹ بنانا چاہتے ہیں؟",
    createAccount: "اکاؤنٹ بنائیں",
    invalidEmail: "براہ کرم درست ای میل ایڈریس درج کریں۔",
    shortPassword: "پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔",
    invalidCredentials: "ای میل یا پاس ورڈ درست نہیں۔ دوبارہ کوشش کریں۔",
    networkError: "اس وقت لاگ اِن مکمل نہیں ہو سکا۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔",
  },
  ar: {
    email: "البريد الإلكتروني",
    emailPlaceholder: "you@example.com",
    password: "كلمة المرور",
    passwordPlaceholder: "أدخل كلمة المرور",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    rememberMe: "تذكرني",
    forgotPassword: "هل نسيت كلمة المرور؟",
    submit: "تسجيل الدخول",
    submitting: "جارٍ تسجيل الدخول...",
    noAccount: "جديد في أكاديمية شيخ أبو إبراهيم؟",
    createAccount: "أنشئ حسابًا",
    invalidEmail: "يرجى إدخال بريد إلكتروني صحيح.",
    shortPassword: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    invalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة. حاول مرة أخرى.",
    networkError: "تعذر تسجيل الدخول الآن. تحقق من اتصالك وحاول مرة أخرى.",
  },
} as const;

function resolveAuthorizedDestination(
  nextPath: string | undefined,
  role: string | undefined,
  dashboardPath: string | undefined
) {
  const fallback = dashboardPath || "/student";
  if (!nextPath) {
    return fallback;
  }

  if (nextPath.startsWith("/admin")) {
    return ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(role || "") ? nextPath : fallback;
  }

  if (nextPath.startsWith("/teacher")) {
    return role === "TEACHER" ? nextPath : fallback;
  }

  if (nextPath.startsWith("/student")) {
    return ["STUDENT", "PARENT"].includes(role || "") ? nextPath : fallback;
  }

  return nextPath;
}

export function LoginForm({ nextPath, locale }: LoginFormProps) {
  const copy = copyByLocale[locale];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(REMEMBER_EMAIL_KEY);
        if (saved) {
          setEmail(saved);
          setRememberMe(true);
        }
      } catch {
        // Ignore storage access errors.
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || submitLockRef.current) return;
    setError("");
    setEmailError("");
    setPasswordError("");

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError(copy.invalidEmail);
      return;
    }

    if (password.length < 8) {
      setPasswordError(copy.shortPassword);
      return;
    }

    submitLockRef.current = true;
    setIsLoading(true);
    let navigating = false;

    try {
      const initRes = await fetch("/api/admin/otp/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      const initData = (await initRes.json().catch(() => ({}))) as {
        ok?: boolean;
        requiresOtp?: boolean;
        error?: string;
      };

      if (!initRes.ok || !initData.ok) {
        setError(initData.error || copy.invalidCredentials);
        return;
      }

      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
        } else {
          window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage access errors.
      }

      if (initData.requiresOtp) {
        const target = nextPath
          ? `/admin-verify?next=${encodeURIComponent(nextPath)}`
          : "/admin-verify";
        navigating = true;
        window.location.assign(target);
        return;
      }

      const result = await signIn("credentials", {
        email: trimmedEmail,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError(copy.invalidCredentials);
        return;
      }

      let session = await getSession();
      if (!session?.user?.role) {
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        session = await getSession();
      }

      const destination = resolveAuthorizedDestination(
        nextPath,
        session?.user?.role,
        session?.user?.dashboardPath
      );

      navigating = true;
      window.location.assign(destination);
    } catch {
      setError(copy.networkError);
    } finally {
      if (!navigating) {
        submitLockRef.current = false;
        setIsLoading(false);
      }
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.field}>
        <label htmlFor="login-email">{copy.email}</label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (emailError) setEmailError("");
          }}
          placeholder={copy.emailPlaceholder}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? "login-email-error" : undefined}
          required
        />
        {emailError ? (
          <span id="login-email-error" className={styles.fieldError} role="alert">
            {emailError}
          </span>
        ) : null}
      </div>

      <div className={styles.field}>
        <label htmlFor="login-password">{copy.password}</label>
        <div className={styles.inputWrap}>
          <input
            id="login-password"
            className={styles.inputWithAction}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (passwordError) setPasswordError("");
            }}
            placeholder={copy.passwordPlaceholder}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? "login-password-error" : undefined}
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
        {passwordError ? (
          <span id="login-password-error" className={styles.fieldError} role="alert">
            {passwordError}
          </span>
        ) : null}
      </div>

      <div className={styles.rowBetween}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
          />
          <span>{copy.rememberMe}</span>
        </label>

        <Link href="/forgot-password" className={styles.forgotLink}>
          {copy.forgotPassword}
        </Link>
      </div>

      {error ? (
        <div className={styles.error} role="alert">
          {error}
        </div>
      ) : null}

      <Button type="submit" className={styles.submit} disabled={isLoading}>
        {isLoading ? copy.submitting : copy.submit}
      </Button>

      <div className={styles.footer}>
        <span>{copy.noAccount}</span>
        <Link href="/register">{copy.createAccount}</Link>
      </div>
    </form>
  );
}
