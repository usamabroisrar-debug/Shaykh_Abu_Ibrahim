import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import styles from "@/components/auth/AuthForms.module.css";
import { auth, getDashboardPath } from "@/lib/auth";
import { getLocaleFromCookies, type SiteLocale } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";
import { sanitizeRedirectPath } from "@/lib/security";

export const metadata = buildMetadata({
  title: "Login",
  description:
    "Sign in to your Shaykh Abu Ibrahim Islamic Academy account to continue your learning journey.",
  path: "/login",
  noIndex: true,
});

const allowedNextPrefixes = [
  "/admin",
  "/teacher",
  "/student",
  "/live-class",
  "/courses",
  "/admission",
];

function getSafeNextPath(next?: string) {
  const sanitized = sanitizeRedirectPath(next, "");
  if (
    sanitized &&
    allowedNextPrefixes.some(
      (prefix) => sanitized === prefix || sanitized.startsWith(`${prefix}/`) || sanitized.startsWith(`${prefix}?`)
    )
  ) {
    return sanitized;
  }

  return undefined;
}

function getRedirectPathForSignedInUser(nextPath: string | undefined, role?: string | null) {
  const ownDashboardPath = getDashboardPath(role);

  if (!nextPath) {
    return ownDashboardPath;
  }

  if (nextPath.startsWith("/admin")) {
    return ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(role || "")
      ? nextPath
      : ownDashboardPath;
  }

  if (nextPath.startsWith("/teacher")) {
    return role === "TEACHER" ? nextPath : ownDashboardPath;
  }

  if (nextPath.startsWith("/student")) {
    return ["STUDENT", "PARENT"].includes(role || "") ? nextPath : ownDashboardPath;
  }

  return nextPath;
}

const loginCopy: Record<
  SiteLocale,
  {
    title: string;
    subtitle: string;
    registeredNotice: string;
  }
> = {
  en: {
    title: "Welcome Back",
    subtitle: "Continue your Islamic learning journey.",
    registeredNotice: "Your account is ready. Please sign in to continue.",
  },
  ur: {
    title: "خوش آمدید",
    subtitle: "اپنا اسلامی تعلیمی سفر جاری رکھیں۔",
    registeredNotice: "آپ کا اکاؤنٹ تیار ہے۔ جاری رکھنے کے لیے لاگ اِن کریں۔",
  },
  ar: {
    title: "مرحبًا بعودتك",
    subtitle: "واصل رحلتك في التعلّم الإسلامي.",
    registeredNotice: "حسابك جاهز الآن. يرجى تسجيل الدخول للمتابعة.",
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; registered?: string }>;
}) {
  const params = await searchParams;
  const locale = getLocaleFromCookies(await cookies());
  const nextPath = getSafeNextPath(params.next);
  const session = await auth();

  if (session?.user?.id) {
    redirect(getRedirectPathForSignedInUser(nextPath, session.user.role));
  }

  const copy = loginCopy[locale];

  return (
    <AuthShell locale={locale} mode="centered">
      <h1 className={styles.title}>{copy.title}</h1>
      <p className={styles.description}>{copy.subtitle}</p>
      {params.registered === "1" ? (
        <div className={styles.message} role="status" style={{ marginBottom: 16 }}>
          {copy.registeredNotice}
        </div>
      ) : null}
      <LoginForm nextPath={nextPath} locale={locale} />
    </AuthShell>
  );
}
