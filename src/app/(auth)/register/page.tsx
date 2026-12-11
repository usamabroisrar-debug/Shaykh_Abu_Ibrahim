import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import styles from "@/components/auth/AuthForms.module.css";
import { auth, getDashboardPath } from "@/lib/auth";
import { getLocaleFromCookies } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata({
  title: "Create Account",
  description:
    "Create a student or parent account at Shaykh Abu Ibrahim Islamic Academy for courses, admissions, and learning progress.",
  path: "/register",
});

export default async function RegisterPage() {
  const locale = getLocaleFromCookies(await cookies());
  const session = await auth();

  if (session?.user?.id) {
    redirect(getDashboardPath(session.user.role));
  }

  const copy = {
    en: {
      eyebrow: "New account",
      title: "Begin your Islamic learning journey",
      description:
        "Create a student or parent account in seconds. Course preferences, guardian details, and class schedules can be completed during admission.",
      benefits: [
        {
          title: "Simple 1-step registration",
          text: "Start with your name, email, and password — no lengthy forms upfront.",
        },
        {
          title: "Student & parent ready",
          text: "Track courses, live classes, attendance, and certificates in one place.",
        },
        {
          title: "Protected academy access",
          text: "Your account and learning records stay private and role-protected.",
        },
      ],
      cardEyebrow: "Register",
      cardTitle: "Create your account",
      cardDescription:
        "You will be signed in automatically and taken to your learning dashboard.",
    },
    ur: {
      eyebrow: "نیا اکاؤنٹ",
      title: "اپنا اسلامی تعلیمی سفر شروع کریں",
      description:
        "چند لمحوں میں طالب علم یا والدین کا اکاؤنٹ بنائیں۔ کورس ترجیحات، سرپرست کی تفصیلات، اور کلاس ٹائمنگ داخلہ فارم میں مکمل کی جا سکتی ہیں۔",
      benefits: [
        {
          title: "آسان ایک مرحلہ رجسٹریشن",
          text: "صرف نام، ای میل، اور پاس ورڈ سے آغاز کریں — طویل فارم کی ضرورت نہیں۔",
        },
        {
          title: "طلبہ اور والدین کے لیے تیار",
          text: "کورسز، لائیو کلاسز، حاضری، اور سرٹیفکیٹس ایک ہی جگہ دیکھیں۔",
        },
        {
          title: "محفوظ اکیڈمی رسائی",
          text: "آپ کا اکاؤنٹ اور تعلیمی ریکارڈ مکمل طور پر محفوظ رہتا ہے۔",
        },
      ],
      cardEyebrow: "رجسٹر",
      cardTitle: "اپنا اکاؤنٹ بنائیں",
      cardDescription:
        "اکاؤنٹ بننے کے بعد آپ خودکار طور پر لاگ اِن ہو کر اپنے ڈیش بورڈ پر پہنچ جائیں گے۔",
    },
    ar: {
      eyebrow: "حساب جديد",
      title: "ابدأ رحلتك في التعلّم الإسلامي",
      description:
        "أنشئ حساب طالب أو ولي أمر في ثوانٍ. يمكن استكمال تفضيلات الدورات وبيانات ولي الأمر والجدول لاحقًا عند التقديم.",
      benefits: [
        {
          title: "تسجيل بسيط في خطوة واحدة",
          text: "ابدأ بالاسم والبريد الإلكتروني وكلمة المرور دون نماذج طويلة مسبقًا.",
        },
        {
          title: "مناسب للطلاب وأولياء الأمور",
          text: "تابع الدورات والدروس المباشرة والحضور والشهادات في مكان واحد.",
        },
        {
          title: "وصول محمي للأكاديمية",
          text: "يبقى حسابك وسجلاتك التعليمية خاصة ومحمية.",
        },
      ],
      cardEyebrow: "تسجيل",
      cardTitle: "أنشئ حسابك",
      cardDescription:
        "سيتم تسجيل دخولك تلقائيًا ونقلك إلى لوحة التعلّم الخاصة بك.",
    },
  }[locale];

  return (
    <AuthShell
      locale={locale}
      mode="split"
      eyebrow={copy.eyebrow}
      title={copy.title}
      description={copy.description}
      benefits={copy.benefits}
    >
      <span className={styles.eyebrow}>{copy.cardEyebrow}</span>
      <h2 className={styles.title}>{copy.cardTitle}</h2>
      <p className={styles.description}>{copy.cardDescription}</p>
      <RegisterForm locale={locale} />
    </AuthShell>
  );
}
