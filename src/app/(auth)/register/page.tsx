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
    "Create a student or teacher account at Shaykh Abu Ibrahim Islamic Academy for courses, teaching applications, and learning progress.",
  path: "/register",
  noIndex: true,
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
        "Create a student or teacher account in seconds. Course preferences, teaching details, and class schedules can be completed after registration.",
      benefits: [
        {
          title: "Simple 1-step registration",
          text: "Start with your name, email, and password — no lengthy forms upfront.",
        },
        {
          title: "Student & teacher portals",
          text: "Students access courses and live classes; teachers enter a secure approval workflow.",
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
        "چند لمحوں میں طالب علم یا استاد کا اکاؤنٹ بنائیں۔ کورس ترجیحات اور تدریسی تفصیلات رجسٹریشن کے بعد مکمل کی جا سکتی ہیں۔",
      benefits: [
        {
          title: "آسان ایک مرحلہ رجسٹریشن",
          text: "صرف نام، ای میل، اور پاس ورڈ سے آغاز کریں — طویل فارم کی ضرورت نہیں۔",
        },
        {
          title: "طلبہ اور اساتذہ کے لیے تیار",
          text: "طلبہ کورسز اور لائیو کلاسز دیکھ سکتے ہیں؛ اساتذہ منظوری کے محفوظ مرحلے میں شامل ہوتے ہیں۔",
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
        "أنشئ حساب طالب أو معلم في ثوانٍ. يمكن استكمال تفضيلات الدورات وبيانات التدريس لاحقًا.",
      benefits: [
        {
          title: "تسجيل بسيط في خطوة واحدة",
          text: "ابدأ بالاسم والبريد الإلكتروني وكلمة المرور دون نماذج طويلة مسبقًا.",
        },
        {
          title: "بوابة للطلاب والمعلمين",
          text: "يتابع الطلاب الدورات والدروس المباشرة، ويدخل المعلمون مسار الموافقة الآمن.",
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
