import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LiquidGlassVault } from "@/components/auth/vault/LiquidGlassVault";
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
  noIndex: true,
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

  return (
    <LiquidGlassVault
      mode="live"
      locale={locale}
      nextPath={safeNext}
      initialMaskedEmail={status.maskedEmail}
      initialExpiresAt={status.expiresAt}
      initialResendAvailableAt={status.resendAvailableAt}
    />
  );
}
