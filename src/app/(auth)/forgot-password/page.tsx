import { cookies } from "next/headers";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import styles from "@/components/auth/AuthForms.module.css";
import { getLocaleFromCookies } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata({
  title: "Forgot Password",
  description:
    "Request a secure password reset link for your Shaykh Abu Ibrahim academy account.",
  path: "/forgot-password",
  noIndex: true,
});

export default async function ForgotPasswordPage() {
  const locale = getLocaleFromCookies(await cookies());
  const copy = {
    en: {
      cardEyebrow: "Account Recovery",
      cardTitle: "Forgot your password?",
      cardDescription:
        "Enter the email address linked to your account and we will send you a single-use reset link.",
    },
    ur: {
      cardEyebrow: "اکاؤنٹ بحالی",
      cardTitle: "پاس ورڈ بھول گئے؟",
      cardDescription:
        "اپنے اکاؤنٹ سے منسلک ای میل ایڈریس درج کریں، ہم آپ کو ایک بار استعمال ہونے والا ری سیٹ لنک بھیجیں گے۔",
    },
    ar: {
      cardEyebrow: "استرداد الحساب",
      cardTitle: "هل نسيت كلمة المرور؟",
      cardDescription:
        "أدخل البريد الإلكتروني المرتبط بحسابك وسنرسل لك رابط إعادة تعيين يستخدم لمرة واحدة.",
    },
  }[locale];

  return (
    <AuthShell locale={locale} mode="centered">
      <span className={styles.eyebrow}>{copy.cardEyebrow}</span>
      <h1 className={styles.title}>{copy.cardTitle}</h1>
      <p className={styles.description}>{copy.cardDescription}</p>
      <ForgotPasswordForm locale={locale} />
    </AuthShell>
  );
}
