import { cookies } from "next/headers";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import styles from "@/components/auth/AuthForms.module.css";
import { getLocaleFromCookies } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata({
  title: "Reset Password",
  description:
    "Set a new password for your Shaykh Abu Ibrahim academy account and return to your dashboard.",
  path: "/reset-password",
  noIndex: true,
});

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const locale = getLocaleFromCookies(await cookies());
  const copy = {
    en: {
      cardEyebrow: "Password Reset",
      cardTitle: "Set a new password",
      cardDescription: "Choose a strong new password for your academy account.",
    },
    ur: {
      cardEyebrow: "پاس ورڈ ری سیٹ",
      cardTitle: "نیا پاس ورڈ مقرر کریں",
      cardDescription: "اپنے اکاؤنٹ کے لیے ایک مضبوط نیا پاس ورڈ منتخب کریں۔",
    },
    ar: {
      cardEyebrow: "إعادة تعيين كلمة المرور",
      cardTitle: "تعيين كلمة مرور جديدة",
      cardDescription: "اختر كلمة مرور جديدة وقوية لحسابك في الأكاديمية.",
    },
  }[locale];

  return (
    <AuthShell locale={locale} mode="centered">
      <span className={styles.eyebrow}>{copy.cardEyebrow}</span>
      <h1 className={styles.title}>{copy.cardTitle}</h1>
      <p className={styles.description}>{copy.cardDescription}</p>
      <ResetPasswordForm token={params.token || ""} locale={locale} />
    </AuthShell>
  );
}
