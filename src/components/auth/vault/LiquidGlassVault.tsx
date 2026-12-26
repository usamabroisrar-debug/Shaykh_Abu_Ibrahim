"use client";

import Link from "next/link";
import { Space_Grotesk } from "next/font/google";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import gsap from "gsap";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Play,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { signIn } from "next-auth/react";
import type { SiteLocale } from "@/lib/locale";
import { VAULT_TIMINGS } from "./vault-timings";
import styles from "./LiquidGlassVault.module.scss";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

type VaultMode = "live" | "demo";

type LiquidGlassVaultProps = {
  mode: VaultMode;
  locale: SiteLocale;
  nextPath?: string;
  initialMaskedEmail: string;
  initialExpiresAt: string;
  initialResendAvailableAt: string;
};

const copyByLocale = {
  en: {
    eyebrow: "Admin Security Vault",
    demoEyebrow: "DEMO MODE • ISOLATED PREVIEW",
    title: "Two-Factor Verification",
    subtitle: "Enter the 6-digit one-time code sent to your administrator mailbox.",
    demoSubtitle: "Visual simulation only. Code 123456 unlocks; any other code triggers error state.",
    sentTo: "Sent to",
    expiresIn: "Expires",
    expired: "Expired",
    codeLabel: "6-digit verification code",
    verify: "Unlock Admin Vault",
    verifying: "Verifying...",
    resend: "Resend OTP",
    resending: "Sending...",
    resendWait: "Resend in",
    resentMsg: "A new verification code has been sent.",
    incomplete: "Please enter all 6 digits of your verification code.",
    networkError: "Unable to verify right now. Please try again.",
    demoBadOtp: "Demo: Invalid code. Try 123456 for success state.",
    accessGranted: "ACCESS GRANTED",
    accessSub: "Admin identity verified successfully.",
    demoGrantedSub: "Demo simulation complete (no session created).",
    backToLogin: "Back to Sign In",
    backToAcademy: "Back to Academy",
    autoPlay: "Auto-Play Demo",
    frame916: "9:16 Frame",
  },
  ur: {
    eyebrow: "ایڈمن سیکیورٹی والٹ",
    demoEyebrow: "ڈیمو موڈ • صرف نمائش",
    title: "دو مرحلہ ای میل تصدیق",
    subtitle: "اپنے ایڈمن ای میل پر بھیجا گیا 6 ہندسوں کا کوڈ درج کریں۔",
    demoSubtitle: "صرف بصری ڈیمو: کوڈ 123456 کامیابی دکھائے گا، کوئی بھی دوسرا کوڈ خرابی دکھائے گا۔",
    sentTo: "کوڈ بھیجا گیا",
    expiresIn: "میعاد",
    expired: "ختم",
    codeLabel: "6 ہندسوں کا تصدیقی کوڈ",
    verify: "ایڈمن پینل کھولیں",
    verifying: "تصدیق جاری ہے...",
    resend: "کوڈ دوبارہ بھیجیں",
    resending: "بھیجا جا رہا ہے...",
    resendWait: "دوبارہ بھیجیں",
    resentMsg: "نیا تصدیقی کوڈ بھیج دیا گیا ہے۔",
    incomplete: "براہ کرم 6 ہندسوں کا مکمل کوڈ درج کریں۔",
    networkError: "تصدیق مکمل نہیں ہو سکی۔ دوبارہ کوشش کریں۔",
    demoBadOtp: "ڈیمو: غلط کوڈ۔ کامیاب اینیمیشن کے لیے 123456 درج کریں۔",
    accessGranted: "ACCESS GRANTED",
    accessSub: "Admin identity verified successfully.",
    demoGrantedSub: "ڈیمو اینیمیشن مکمل (کوئی سیشن نہیں بنایا گیا)",
    backToLogin: "واپس لاگ اِن",
    backToAcademy: "اکیڈمی پر واپس",
    autoPlay: "آٹو پلے ڈیمو",
    frame916: "9:16 فریم",
  },
  ar: {
    eyebrow: "خزينة أمان الإدارة",
    demoEyebrow: "وضع العرض • معاينة معزولة",
    title: "التحقق الثنائي عبر البريد",
    subtitle: "أدخل رمز التحقق المكون من 6 أرقام المرسل إلى بريد المسؤول.",
    demoSubtitle: "محاكاة بصرية فقط: الرمز 123456 للنجاح، وأي رمز آخر للخطأ.",
    sentTo: "أُرسل إلى",
    expiresIn: "الصلاحية",
    expired: "منتهي",
    codeLabel: "رمز التحقق المكون من 6 أرقام",
    verify: "فتح لوحة الإدارة",
    verifying: "جارٍ التحقق...",
    resend: "إعادة الإرسال",
    resending: "جارٍ الإرسال...",
    resendWait: "إعادة الإرسال خلال",
    resentMsg: "تم إرسال رمز تحقق جديد.",
    incomplete: "يرجى إدخال جميع الأرقام الستة.",
    networkError: "تعذر التحقق الآن. حاول مرة أخرى.",
    demoBadOtp: "عرض: رمز غير صالح. جرب 123456 لعرض النجاح.",
    accessGranted: "ACCESS GRANTED",
    accessSub: "Admin identity verified successfully.",
    demoGrantedSub: "اكتمل العرض التجريبي (لم يتم إنشاء جلسة)",
    backToLogin: "العودة لتسجيل الدخول",
    backToAcademy: "العودة للأكاديمية",
    autoPlay: "تشغيل تلقائي",
    frame916: "إطار 9:16",
  },
} as const;

function formatTimer(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function LiquidGlassVault({
  mode,
  locale,
  nextPath,
  initialMaskedEmail,
  initialExpiresAt,
  initialResendAvailableAt,
}: LiquidGlassVaultProps) {
  const copy = copyByLocale[locale];
  const isDemo = mode === "demo";

  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [maskedEmail, setMaskedEmail] = useState(initialMaskedEmail);
  const [expiresAtMs, setExpiresAtMs] = useState(() => new Date(initialExpiresAt).getTime());
  const [resendAtMs, setResendAtMs] = useState(() => new Date(initialResendAvailableAt).getTime());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [statusKind, setStatusKind] = useState<"idle" | "error" | "success" | "info">("idle");
  const [statusText, setStatusText] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [portraitMode, setPortraitMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const ambientRef = useRef<HTMLDivElement | null>(null);
  const mintAmbientRef = useRef<HTMLDivElement | null>(null);
  const slabRef = useRef<HTMLDivElement | null>(null);
  const panelBodyRef = useRef<HTMLDivElement | null>(null);
  const otpGridRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const glyphRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const highlightRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const statusBannerRef = useRef<HTMLDivElement | null>(null);
  const successOverlayRef = useRef<HTMLDivElement | null>(null);
  const shieldPathRef = useRef<SVGPathElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);

  const verifyLockRef = useRef(false);
  const activeTlRef = useRef<gsap.core.Timeline | null>(null);
  const breathingTweenRef = useRef<gsap.core.Tween | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener?.("change", syncMotion);

    const timer = isDemo ? null : window.setInterval(() => setNowMs(Date.now()), 1000);
    inputRefs.current[0]?.focus();

    const ctx = gsap.context(() => {
      if (mq.matches) return;

      const reveals = pageRef.current?.querySelectorAll("[data-vault-reveal]");
      const slots = slotRefs.current.filter(Boolean) as HTMLDivElement[];
      const tl = gsap.timeline();

      if (ambientRef.current) {
        tl.fromTo(
          ambientRef.current,
          { opacity: 0 },
          {
            opacity: 0.9,
            duration: VAULT_TIMINGS.entrance.ambientDuration,
            ease: VAULT_TIMINGS.entrance.ease,
          },
          0
        );
      }

      if (slabRef.current) {
        tl.fromTo(
          slabRef.current,
          { opacity: 0, y: 16, scale: 0.988 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: VAULT_TIMINGS.entrance.panelDuration,
            ease: VAULT_TIMINGS.entrance.ease,
          },
          0.04
        );
      }

      if (reveals?.length) {
        tl.fromTo(
          reveals,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: VAULT_TIMINGS.entrance.headerDuration,
            stagger: VAULT_TIMINGS.entrance.headerStagger,
            ease: VAULT_TIMINGS.entrance.ease,
          },
          0.14
        );
      }

      if (slots.length) {
        tl.fromTo(
          slots,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: VAULT_TIMINGS.entrance.slotDuration,
            stagger: VAULT_TIMINGS.entrance.slotStagger,
            ease: VAULT_TIMINGS.entrance.ease,
          },
          0.22
        );
      }
    }, pageRef);

    return () => {
      mq.removeEventListener?.("change", syncMotion);
      if (timer) window.clearInterval(timer);
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      breathingTweenRef.current?.kill();
      activeTlRef.current?.kill();
      ctx.revert();
    };
  }, [isDemo]);

  const remainingExpirySec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const remainingResendSec = Math.max(0, Math.ceil((resendAtMs - nowMs) / 1000));
  const isExpired = !isDemo && remainingExpirySec <= 0;

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || e.pointerType !== "mouse" || !pageRef.current || !slabRef.current) return;
    const rect = slabRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pageRef.current.style.setProperty("--tilt-y", `${(nx * 2.4).toFixed(2)}deg`);
    pageRef.current.style.setProperty("--tilt-x", `${(-ny * 2.4).toFixed(2)}deg`);
    pageRef.current.style.setProperty("--spec-x", `${((nx + 0.5) * 100).toFixed(1)}%`);
    pageRef.current.style.setProperty("--spec-y", `${((ny + 0.5) * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    if (!pageRef.current) return;
    pageRef.current.style.setProperty("--tilt-x", "0deg");
    pageRef.current.style.setProperty("--tilt-y", "0deg");
  }

  function animateDigitEnter(index: number) {
    if (reducedMotion) return;
    const glyph = glyphRefs.current[index];
    const highlight = highlightRefs.current[index];
    if (glyph) {
      gsap.fromTo(
        glyph,
        { opacity: 0, scale: 0.84 },
        {
          opacity: 1,
          scale: 1,
          duration: VAULT_TIMINGS.digit.enterDuration,
          ease: VAULT_TIMINGS.digit.ease,
        }
      );
    }
    if (highlight) {
      gsap.fromTo(
        highlight,
        { opacity: 0.34 },
        {
          opacity: 0,
          duration: VAULT_TIMINGS.digit.highlightDuration,
          ease: "power2.out",
        }
      );
    }
  }

  function startVerifyingMotion() {
    if (reducedMotion || !ambientRef.current) return;
    breathingTweenRef.current?.kill();
    breathingTweenRef.current = gsap.fromTo(
      ambientRef.current,
      { opacity: 0.75 },
      {
        opacity: 1,
        duration: VAULT_TIMINGS.verify.breathingDuration,
        yoyo: true,
        repeat: -1,
        ease: "sine.inOut",
      }
    );
  }

  function stopVerifyingMotion() {
    breathingTweenRef.current?.kill();
    breathingTweenRef.current = null;
    if (ambientRef.current) {
      gsap.to(ambientRef.current, { opacity: 0.9, duration: 0.25, ease: "power2.out" });
    }
  }

  function playSuccessSequence(onFinished?: () => void) {
    stopVerifyingMotion();
    setStatusKind("success");
    setStatusText(isDemo ? copy.demoGrantedSub : copy.accessSub);

    if (reducedMotion) {
      if (mintAmbientRef.current) gsap.set(mintAmbientRef.current, { opacity: 0.9, scale: 1 });
      if (successOverlayRef.current) gsap.set(successOverlayRef.current, { opacity: 1 });
      if (shieldPathRef.current) gsap.set(shieldPathRef.current, { strokeDashoffset: 0 });
      if (checkPathRef.current) gsap.set(checkPathRef.current, { strokeDashoffset: 0 });
      if (onFinished) {
        autoTimerRef.current = window.setTimeout(onFinished, 450);
      }
      return;
    }

    activeTlRef.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        if (onFinished) {
          autoTimerRef.current = window.setTimeout(onFinished, VAULT_TIMINGS.success.postGrantHoldMs);
        }
      },
    });

    if (panelBodyRef.current) {
      tl.to(
        panelBodyRef.current,
        { opacity: 0.08, duration: 0.18, ease: "power2.out" },
        0
      );
    }

    if (mintAmbientRef.current) {
      tl.fromTo(
        mintAmbientRef.current,
        { opacity: 0, scale: 0.72 },
        {
          opacity: 0.95,
          scale: 1.08,
          duration: VAULT_TIMINGS.success.ambientMintDuration,
          ease: "power2.out",
        },
        0
      );
    }

    if (successOverlayRef.current) {
      tl.fromTo(
        successOverlayRef.current,
        { opacity: 0, scale: 0.98 },
        {
          opacity: 1,
          scale: 1,
          duration: VAULT_TIMINGS.success.panelRevealDuration,
          ease: "power3.out",
        },
        0.05
      );
    }

    if (shieldPathRef.current) {
      const shieldLen = shieldPathRef.current.getTotalLength?.() || 68;
      tl.fromTo(
        shieldPathRef.current,
        { strokeDasharray: shieldLen, strokeDashoffset: shieldLen },
        {
          strokeDashoffset: 0,
          duration: VAULT_TIMINGS.success.shieldDrawDuration,
          ease: "power2.out",
        },
        0.1
      );
    }

    if (checkPathRef.current) {
      const len = checkPathRef.current.getTotalLength?.() || 36;
      tl.fromTo(
        checkPathRef.current,
        { strokeDasharray: len, strokeDashoffset: len },
        {
          strokeDashoffset: 0,
          duration: VAULT_TIMINGS.success.checkDrawDuration,
          ease: "power2.out",
        },
        0.26
      );
    }

    activeTlRef.current = tl;
  }

  function playErrorSequence(message: string, currentDigits: string[] = digits) {
    stopVerifyingMotion();
    setStatusKind("error");
    setStatusText(message);

    const firstEmpty = currentDigits.findIndex((d) => !d);
    const focusIndex = firstEmpty !== -1 ? firstEmpty : 5;

    if (reducedMotion) {
      inputRefs.current[focusIndex]?.focus();
      return;
    }

    activeTlRef.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        inputRefs.current[focusIndex]?.focus();
      },
    });

    if (otpGridRef.current) {
      tl.fromTo(
        otpGridRef.current,
        { x: 0 },
        {
          keyframes: [
            { x: -5, duration: 0.06 },
            { x: 5, duration: 0.07 },
            { x: -3.5, duration: 0.07 },
            { x: 3.5, duration: 0.07 },
            { x: 0, duration: 0.09 },
          ],
          ease: "power2.out",
        },
        0
      );
    }

    if (statusBannerRef.current) {
      tl.fromTo(
        statusBannerRef.current,
        { opacity: 0, y: -4 },
        { opacity: 1, y: 0, duration: VAULT_TIMINGS.error.bannerDuration, ease: "power2.out" },
        0.04
      );
    }

    activeTlRef.current = tl;
  }

  function resetDemoStage() {
    stopVerifyingMotion();
    activeTlRef.current?.kill();
    if (panelBodyRef.current) gsap.set(panelBodyRef.current, { opacity: 1 });
    if (mintAmbientRef.current) gsap.set(mintAmbientRef.current, { opacity: 0, scale: 0.72 });
    if (successOverlayRef.current) gsap.set(successOverlayRef.current, { opacity: 0, scale: 0.98 });
    if (shieldPathRef.current) {
      const shieldLen = shieldPathRef.current.getTotalLength?.() || 68;
      gsap.set(shieldPathRef.current, { strokeDasharray: shieldLen, strokeDashoffset: shieldLen });
    }
    if (checkPathRef.current) {
      const len = checkPathRef.current.getTotalLength?.() || 36;
      gsap.set(checkPathRef.current, { strokeDasharray: len, strokeDashoffset: len });
    }
    setStatusKind("idle");
    setStatusText("");
  }

  function handleDigitChange(index: number, rawValue: string) {
    if (isVerifying) return;
    if (isDemo && statusKind === "success") resetDemoStage();
    if (statusKind === "error") {
      setStatusKind("idle");
      setStatusText("");
    }
    const clean = rawValue.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < clean.length && index + i < 6; i += 1) {
        next[index + i] = clean[i];
        animateDigitEnter(index + i);
      }
      setDigits(next);
      inputRefs.current[Math.min(5, index + clean.length)]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    animateDigitEnter(index);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    if (isDemo && statusKind === "success") resetDemoStage();
    if (statusKind === "error") {
      setStatusKind("idle");
      setStatusText("");
    }
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
      animateDigitEnter(i);
    }
    setDigits(next);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  }

  async function executeVerification(otpOverride?: string, digitsSnapshot?: string[]) {
    if (isVerifying || verifyLockRef.current) return;
    const currentDigits = digitsSnapshot ?? digits;
    const otp = (otpOverride ?? currentDigits.join("")).trim();
    if (!/^\d{6}$/.test(otp)) {
      playErrorSequence(copy.incomplete, currentDigits);
      return;
    }

    verifyLockRef.current = true;
    setIsVerifying(true);
    setStatusKind("info");
    setStatusText(copy.verifying);
    startVerifyingMotion();

    if (isDemo) {
      autoTimerRef.current = window.setTimeout(() => {
        if (otp === "123456") {
          playSuccessSequence(() => {
            verifyLockRef.current = false;
            setIsVerifying(false);
          });
        } else {
          playErrorSequence(copy.demoBadOtp, currentDigits);
          verifyLockRef.current = false;
          setIsVerifying(false);
        }
      }, VAULT_TIMINGS.verify.demoSimulatedMs);
      return;
    }

    let navigating = false;
    try {
      const res = await fetch("/api/admin/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        exchangeToken?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.email || !data.exchangeToken) {
        playErrorSequence(data.error || copy.networkError, currentDigits);
        return;
      }

      const authResult = await signIn("credentials", {
        email: data.email,
        otpExchangeToken: data.exchangeToken,
        redirect: false,
      });

      if (!authResult || authResult.error) {
        playErrorSequence(copy.networkError, currentDigits);
        return;
      }

      navigating = true;
      const destination = nextPath && nextPath.startsWith("/admin") ? nextPath : "/admin";
      playSuccessSequence(() => {
        window.location.assign(destination);
      });
    } catch {
      playErrorSequence(copy.networkError, currentDigits);
    } finally {
      if (!navigating) {
        verifyLockRef.current = false;
        setIsVerifying(false);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void executeVerification();
  }

  async function handleResend() {
    if (isResending || remainingResendSec > 0 || isDemo) return;
    setStatusKind("idle");
    setStatusText("");
    setIsResending(true);
    try {
      const res = await fetch("/api/admin/otp/resend", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        maskedEmail?: string;
        expiresAt?: string;
        resendAvailableAt?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusKind("error");
        setStatusText(data.error || copy.networkError);
        return;
      }
      if (data.maskedEmail) setMaskedEmail(data.maskedEmail);
      if (data.expiresAt) setExpiresAtMs(new Date(data.expiresAt).getTime());
      if (data.resendAvailableAt) setResendAtMs(new Date(data.resendAvailableAt).getTime());
      setDigits(["", "", "", "", "", ""]);
      setStatusKind("info");
      setStatusText(copy.resentMsg);
      inputRefs.current[0]?.focus();
    } catch {
      setStatusKind("error");
      setStatusText(copy.networkError);
    } finally {
      setIsResending(false);
    }
  }

  function runAutoPlayDemo() {
    if (!isDemo || isVerifying) return;
    resetDemoStage();
    setDigits(["", "", "", "", "", ""]);
    const sample = "123456";
    const snapshot = sample.split("");
    let step = 0;
    const typeNext = () => {
      if (step < 6) {
        const idx = step;
        setDigits((prev) => {
          const next = [...prev];
          next[idx] = sample[idx];
          return next;
        });
        animateDigitEnter(idx);
        step += 1;
        autoTimerRef.current = window.setTimeout(typeNext, VAULT_TIMINGS.demo.autoTypeDelayMs);
      } else {
        autoTimerRef.current = window.setTimeout(() => {
          void executeVerification(sample, snapshot);
        }, 220);
      }
    };
    typeNext();
  }

  return (
    <div
      ref={pageRef}
      className={`${styles.vaultPage} ${spaceGrotesk.className}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div ref={ambientRef} className={styles.ambientStage} aria-hidden="true">
        <div className={styles.auroraCyan} />
        <div className={styles.auroraViolet} />
        <div ref={mintAmbientRef} className={styles.mintAmbient} />
      </div>
      <div className={styles.filmGrain} aria-hidden="true" />

      <div className={styles.topBar}>
        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={14} aria-hidden="true" />
          {copy.backToAcademy}
        </Link>

        {isDemo ? (
          <div className={styles.demoControls}>
            <span className={styles.demoBadge}>
              <FlaskConical size={13} aria-hidden="true" />
              DEMO MODE
            </span>
            <button
              type="button"
              className={styles.demoActionBtn}
              onClick={() => setPortraitMode((p) => !p)}
              aria-pressed={portraitMode}
            >
              <Smartphone size={13} aria-hidden="true" />
              {copy.frame916}
            </button>
            <button
              type="button"
              className={styles.demoActionBtn}
              onClick={runAutoPlayDemo}
              disabled={isVerifying}
            >
              <Play size={13} aria-hidden="true" />
              {copy.autoPlay}
            </button>
          </div>
        ) : null}
      </div>

      <div className={portraitMode ? styles.portraitMode : styles.portraitStage}>
        <div ref={slabRef} className={styles.slabWrap}>
          <section
            className={`${styles.glassSlab} ${
              isVerifying ? styles.glassSlabVerifying : ""
            } ${statusKind === "success" ? styles.glassSlabSuccess : ""}`}
            aria-label={copy.title}
          >
            <div className={styles.specular} aria-hidden="true" />

            <div ref={panelBodyRef}>
              <header className={styles.header} data-vault-reveal>
              <span className={styles.eyebrow}>
                <ShieldCheck size={13} aria-hidden="true" />
                {isDemo ? copy.demoEyebrow : copy.eyebrow}
              </span>
              <h1 className={styles.title}>{copy.title}</h1>
              <p className={styles.subtitle}>{isDemo ? copy.demoSubtitle : copy.subtitle}</p>
            </header>

            <div className={styles.metaPill} data-vault-reveal>
              <span className={styles.metaEmail}>
                {copy.sentTo}: {maskedEmail}
              </span>
              <span
                className={isExpired ? styles.metaExpired : styles.metaTimer}
                aria-live="polite"
              >
                {isDemo
                  ? "Code: 123456"
                  : isExpired
                    ? copy.expired
                    : `${copy.expiresIn} ${formatTimer(remainingExpirySec)}`}
              </span>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className={`${styles.slotsWrap} ${isVerifying ? styles.slotsDimmed : ""}`}>
                <div
                  ref={otpGridRef}
                  className={styles.otpGrid}
                  role="group"
                  aria-label={copy.codeLabel}
                >
                  {digits.map((digit, index) => (
                    <div
                      key={index}
                      ref={(el) => {
                        slotRefs.current[index] = el;
                      }}
                      className={styles.slotBox}
                    >
                      <input
                        id={`admin-otp-${index}`}
                        ref={(el) => {
                          inputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        aria-label={`Digit ${index + 1}`}
                        aria-invalid={statusKind === "error"}
                        className={`${styles.digitInput} ${
                          digit ? styles.digitFilled : ""
                        } ${statusKind === "error" ? styles.digitError : ""}`}
                        value={digit}
                        onChange={(e) => handleDigitChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        onPaste={handlePaste}
                        disabled={isVerifying}
                      />
                      <span
                        ref={(el) => {
                          glyphRefs.current[index] = el;
                        }}
                        className={styles.digitGlyph}
                        aria-hidden="true"
                      >
                        {digit}
                      </span>
                      <span
                        ref={(el) => {
                          highlightRefs.current[index] = el;
                        }}
                        className={styles.slotHighlight}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {statusKind !== "idle" && statusKind !== "success" && statusText ? (
                <div
                  ref={statusBannerRef}
                  className={`${styles.statusBanner} ${
                    statusKind === "error" ? styles.statusError : styles.statusInfo
                  }`}
                  role={statusKind === "error" ? "alert" : "status"}
                  aria-live={statusKind === "error" ? "assertive" : "polite"}
                >
                  {statusKind === "error" ? (
                    <AlertTriangle size={15} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={15} aria-hidden="true" />
                  )}
                  <span>{statusText}</span>
                </div>
              ) : null}

              <div className={styles.actionsRow} data-vault-reveal>
                {!isDemo ? (
                  <button
                    type="button"
                    className={styles.resendBtn}
                    disabled={isResending || remainingResendSec > 0 || isVerifying}
                    onClick={handleResend}
                  >
                    {isResending
                      ? copy.resending
                      : remainingResendSec > 0
                        ? `${copy.resendWait} ${remainingResendSec}s`
                        : copy.resend}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.resendBtn}
                    onClick={() => {
                      resetDemoStage();
                      setDigits(["", "", "", "", "", ""]);
                      inputRefs.current[0]?.focus();
                    }}
                    disabled={isVerifying}
                  >
                    Reset Demo
                  </button>
                )}

                <Link href="/login" className={styles.resendBtn} style={{ textDecoration: "none" }}>
                  {copy.backToLogin}
                </Link>
              </div>

              <button
                type="submit"
                className={`${styles.verifyBtn} ${isVerifying ? styles.verifyBtnLoading : ""}`}
                disabled={isVerifying || isExpired}
              >
                {isVerifying ? (
                  <>
                    <svg className={styles.btnRing} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        stroke="rgba(94, 234, 212, 0.24)"
                        strokeWidth="2.5"
                      />
                      <path
                        d="M12 3a9 9 0 0 1 9 9"
                        stroke="#5eead4"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span>{copy.verifying}</span>
                  </>
                ) : (
                  copy.verify
                )}
              </button>
            </form>
            </div>

            <div
              ref={successOverlayRef}
              className={`${styles.successOverlay} ${
                statusKind === "success" ? styles.successOverlayActive : ""
              }`}
              aria-hidden={statusKind !== "success"}
            >
              <div className={styles.successRingWrap}>
                <svg width="56" height="56" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    ref={shieldPathRef}
                    d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                    stroke="#34d399"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    ref={checkPathRef}
                    d="M9 12.2l2 2 4-4"
                    stroke="#34d399"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h2>{copy.accessGranted}</h2>
              <p>{isDemo ? copy.demoGrantedSub : copy.accessSub}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
