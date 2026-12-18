"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import styles from "./AuthForms.module.css";

type RegisterFormProps = {
  locale: SiteLocale;
};

type RegisterRole = "STUDENT" | "TEACHER";

const copyByLocale = {
  en: {
    accountType: "Account type",
    student: "Student",
    teacher: "Teacher",
    teacherNotice:
      "Teacher registrations require administrator approval before accessing the Teacher Portal.",
    fullName: "Full name",
    fullNamePlaceholder: "Muhammad Ahmed",
    email: "Email address",
    emailPlaceholder: "you@example.com",
    phone: "Phone / WhatsApp",
    optional: "(optional)",
    phonePlaceholder: "+92 300 1234567",
    password: "Password",
    confirmPassword: "Confirm password",
    passwordPlaceholder: "Minimum 8 characters",
    confirmPlaceholder: "Re-enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    passwordHint: "Use at least 8 characters. Mix uppercase, numbers & symbols for stronger security.",
    strengthLabels: ["Too short", "Weak", "Fair", "Good", "Strong"],
    nameError: "Please enter your full name (at least 2 characters).",
    emailError: "Please enter a valid email address.",
    passwordLengthError: "Password must be at least 8 characters.",
    passwordMismatch: "Passwords do not match.",
    duplicateEmail: "An account with this email already exists.",
    failed: "Registration could not be completed.",
    networkError: "Unable to create your account right now. Please try again.",
    success: "Account created! Signing you in...",
    teacherSuccess: "Teacher application submitted! Redirecting to your approval status...",
    creating: "Creating account...",
    create: "Create Account",
    already: "Already have an account?",
    login: "Sign in",
  },
  ur: {
    accountType: "اکاؤنٹ کی قسم",
    student: "طالب علم",
    teacher: "استاد",
    teacherNotice:
      "استاد کے اکاؤنٹ کو ٹیچر پورٹل تک رسائی سے پہلے منتظم کی منظوری درکار ہوتی ہے۔",
    fullName: "پورا نام",
    fullNamePlaceholder: "محمد احمد",
    email: "ای میل ایڈریس",
    emailPlaceholder: "you@example.com",
    phone: "فون / واٹس ایپ",
    optional: "(اختیاری)",
    phonePlaceholder: "+92 300 1234567",
    password: "پاس ورڈ",
    confirmPassword: "پاس ورڈ کی تصدیق",
    passwordPlaceholder: "کم از کم 8 حروف",
    confirmPlaceholder: "پاس ورڈ دوبارہ لکھیں",
    showPassword: "پاس ورڈ دکھائیں",
    hidePassword: "پاس ورڈ چھپائیں",
    passwordHint: "کم از کم 8 حروف استعمال کریں۔ مضبوطی کے لیے بڑے حروف، اعداد اور علامات شامل کریں۔",
    strengthLabels: ["بہت مختصر", "کمزور", "درمیانہ", "اچھا", "مضبوط"],
    nameError: "براہ کرم اپنا پورا نام درج کریں (کم از کم 2 حروف)۔",
    emailError: "براہ کرم درست ای میل ایڈریس درج کریں۔",
    passwordLengthError: "پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔",
    passwordMismatch: "دونوں پاس ورڈ ایک جیسے نہیں ہیں۔",
    duplicateEmail: "اس ای میل کے ساتھ اکاؤنٹ پہلے سے موجود ہے۔",
    failed: "رجسٹریشن مکمل نہیں ہو سکی۔",
    networkError: "اس وقت اکاؤنٹ نہیں بن سکا۔ براہ کرم دوبارہ کوشش کریں۔",
    success: "اکاؤنٹ بن گیا! لاگ اِن کیا جا رہا ہے...",
    teacherSuccess: "استاد کی درخواست جمع ہو گئی! منظوری کے صفحے پر منتقل کیا جا رہا ہے...",
    creating: "اکاؤنٹ بنایا جا رہا ہے...",
    create: "اکاؤنٹ بنائیں",
    already: "کیا آپ کے پاس پہلے سے اکاؤنٹ ہے؟",
    login: "لاگ اِن کریں",
  },
  ar: {
    accountType: "نوع الحساب",
    student: "طالب",
    teacher: "معلم",
    teacherNotice:
      "تتطلب حسابات المعلمين موافقة الإدارة قبل الوصول إلى بوابة المعلم.",
    fullName: "الاسم الكامل",
    fullNamePlaceholder: "محمد أحمد",
    email: "البريد الإلكتروني",
    emailPlaceholder: "you@example.com",
    phone: "الهاتف / واتساب",
    optional: "(اختياري)",
    phonePlaceholder: "+966 50 123 4567",
    password: "كلمة المرور",
    confirmPassword: "تأكيد كلمة المرور",
    passwordPlaceholder: "8 أحرف على الأقل",
    confirmPlaceholder: "أعد إدخال كلمة المرور",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    passwordHint: "استخدم 8 أحرف على الأقل، واخلط بين الأحرف الكبيرة والأرقام والرموز لحماية أقوى.",
    strengthLabels: ["قصيرة جدًا", "ضعيفة", "مقبولة", "جيدة", "قوية"],
    nameError: "يرجى إدخال الاسم الكامل (حرفان على الأقل).",
    emailError: "يرجى إدخال بريد إلكتروني صحيح.",
    passwordLengthError: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    passwordMismatch: "كلمتا المرور غير متطابقتين.",
    duplicateEmail: "يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل.",
    failed: "تعذر إكمال التسجيل.",
    networkError: "تعذر إنشاء الحساب الآن. يرجى المحاولة مرة أخرى.",
    success: "تم إنشاء الحساب! جارٍ تسجيل الدخول...",
    teacherSuccess: "تم إرسال طلب المعلم! جارٍ التوجيه إلى صفحة حالة الموافقة...",
    creating: "جارٍ إنشاء الحساب...",
    create: "إنشاء الحساب",
    already: "هل لديك حساب بالفعل؟",
    login: "تسجيل الدخول",
  },
} as const;

function getPasswordStrength(password: string): { score: number; color: string } {
  if (!password || password.length < 8) {
    return { score: password ? 0 : -1, color: "#ef4444" };
  }
  let score = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password) && password.length >= 10) score += 1;

  const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#065f46"];
  return { score, color: colors[score] };
}

export function RegisterForm({ locale }: RegisterFormProps) {
  const copy = copyByLocale[locale];
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("STUDENT");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const strength = getPasswordStrength(password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const errors: typeof fieldErrors = {};
    if (name.trim().length < 2) errors.name = copy.nameError;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = copy.emailError;
    if (password.length < 8) errors.password = copy.passwordLengthError;
    if (password !== confirmPassword) errors.confirmPassword = copy.passwordMismatch;

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          confirmPassword,
          role,
          phone: phone.trim() || undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 409) {
          setError(copy.duplicateEmail);
        } else {
          setError(data.message || copy.failed);
        }
        return;
      }

      setMessage(role === "TEACHER" ? copy.teacherSuccess : copy.success);

      const signInResult = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (signInResult && !signInResult.error) {
        router.push(role === "TEACHER" ? "/teacher" : "/student");
        router.refresh();
        return;
      }

      router.push("/login?registered=1");
      router.refresh();
    } catch {
      setError(copy.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.field}>
        <label>{copy.accountType}</label>
        <div className={styles.roleToggle} role="group" aria-label={copy.accountType}>
          <button
            type="button"
            className={`${styles.roleOption} ${role === "STUDENT" ? styles.roleOptionActive : ""}`}
            onClick={() => setRole("STUDENT")}
            aria-pressed={role === "STUDENT"}
          >
            {copy.student}
          </button>
          <button
            type="button"
            className={`${styles.roleOption} ${role === "TEACHER" ? styles.roleOptionActive : ""}`}
            onClick={() => setRole("TEACHER")}
            aria-pressed={role === "TEACHER"}
          >
            {copy.teacher}
          </button>
        </div>
        {role === "TEACHER" ? (
          <p className={styles.hint}>{copy.teacherNotice}</p>
        ) : null}
      </div>

      <div className={styles.field}>
        <label htmlFor="register-name">{copy.fullName}</label>
        <input
          id="register-name"
          autoComplete="name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
          }}
          placeholder={copy.fullNamePlaceholder}
          aria-invalid={Boolean(fieldErrors.name)}
          required
        />
        {fieldErrors.name ? (
          <span className={styles.fieldError} role="alert">
            {fieldErrors.name}
          </span>
        ) : null}
      </div>

      <div className={styles.split}>
        <div className={styles.field}>
          <label htmlFor="register-email">{copy.email}</label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            placeholder={copy.emailPlaceholder}
            aria-invalid={Boolean(fieldErrors.email)}
            required
          />
          {fieldErrors.email ? (
            <span className={styles.fieldError} role="alert">
              {fieldErrors.email}
            </span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="register-phone">
            {copy.phone} <span className={styles.optionalTag}>{copy.optional}</span>
          </label>
          <input
            id="register-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder={copy.phonePlaceholder}
          />
        </div>
      </div>

      <div className={styles.split}>
        <div className={styles.field}>
          <label htmlFor="register-password">{copy.password}</label>
          <div className={styles.inputWrap}>
            <input
              id="register-password"
              className={styles.inputWithAction}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              placeholder={copy.passwordPlaceholder}
              aria-invalid={Boolean(fieldErrors.password)}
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
          {fieldErrors.password ? (
            <span className={styles.fieldError} role="alert">
              {fieldErrors.password}
            </span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="register-confirm-password">{copy.confirmPassword}</label>
          <div className={styles.inputWrap}>
            <input
              id="register-confirm-password"
              className={styles.inputWithAction}
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                }
              }}
              placeholder={copy.confirmPlaceholder}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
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
          {fieldErrors.confirmPassword ? (
            <span className={styles.fieldError} role="alert">
              {fieldErrors.confirmPassword}
            </span>
          ) : null}
        </div>
      </div>

      {password ? (
        <div className={styles.strengthBox} aria-live="polite">
          <div className={styles.strengthTrack}>
            <div
              className={styles.strengthFill}
              style={{
                width: `${Math.max(15, ((strength.score + 1) / 5) * 100)}%`,
                backgroundColor: strength.color,
              }}
            />
          </div>
          <div className={styles.strengthMeta}>
            <span>{copy.strengthLabels[Math.max(0, strength.score)]}</span>
          </div>
        </div>
      ) : (
        <span className={styles.fieldHint}>{copy.passwordHint}</span>
      )}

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
        {isLoading ? copy.creating : copy.create}
      </Button>

      <div className={styles.footer}>
        <span>{copy.already}</span>
        <Link href="/login">{copy.login}</Link>
      </div>
    </form>
  );
}
