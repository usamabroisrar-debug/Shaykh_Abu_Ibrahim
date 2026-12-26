import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { AdminOtpForm } from "@/components/auth/AdminOtpForm";
import styles from "@/components/auth/AuthForms.module.css";
import {
  ADMIN_OTP_PENDING_COOKIE,
  getPendingAdminOtpStatus,
} from "@/lib/admin-otp";
import { auth, getDashboardPath } from "@/lib/auth";
import { getLocaleFromCookies } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";
import { sanitizeRedirectPath } from "@/lib/security";

export const metadata = buildMetadata({
  title: "Admin Verification",
  description:
    "Two-factor email verification for Shaykh Abu Ibrahim Islamic Academy administrators.",
  path: "/admin-verify",
});

export default async function AdminVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await auth();
  if (session?.user?.role) {
    redirect(getDashboardPath(session.user.role));
  }

  const resolvedParams = await searchParams;
  const safeNext = sanitizeRedirectPath(resolvedParams.next, "/admin");
  const cookieStore = await cookies();
  const pendingToken = cookieStore.get(ADMIN_OTP_PENDING_COOKIE)?.value || "";
  const status = await getPendingAdminOtpStatus(pendingToken);

  if (!status) {
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }

  const locale = getLocaleFromCookies(cookieStore);

  const pageCopy = {
    en: {
      title: "Two-Factor Email Verification",
      description:
        "Enter the 6-digit one-time verification code sent to your registered administrator email address.",
    },
    ur: {
      title: "ای میل تصدیق (2FA)",
      description:
        "اپنے رجسٹرڈ ایڈمن ای میل ایڈریس پر بھیجا گیا 6 ہندسوں کا تصدیقی کوڈ درج کریں۔",
    },
    ar: {
      title: "التحقق الثنائي عبر البريد",
      description:
        "أدخل رمز التحقق المكون من 6 أرقام المرسل إلى بريد المسؤول المسجل.",
    },
  }[locale];

  return (
    <AuthShell locale={locale} mode="centered">
      <h1 className={styles.title}>{pageCopy.title}</h1>
      <p className={styles.description}>{pageCopy.description}</p>
      <AdminOtpForm
        locale={locale}
        nextPath={safeNext}
        initialMaskedEmail={status.maskedEmail}
        initialExpiresAt={status.expiresAt}
        initialResendAvailableAt={status.resendAvailableAt}
      />
    </AuthShell>
  );
}
