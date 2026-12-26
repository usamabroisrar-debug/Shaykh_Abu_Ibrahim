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
    demoSubtitle: "Visual simulation only. Code 123456 unlocks; any other code triggers error recovery.",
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
    demoBadOtp: "Demo: Invalid code. Try 123456 for success animation.",
    accessGranted: "ACCESS GRANTED",
    accessSub: "Administrator identity verified",
    demoGrantedSub: "Demo simulation complete (no session created)",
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
    accessSub: "ایڈمن تصدیق مکمل ہو گئی",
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
    accessSub: "تم التحقق من هوية المسؤول",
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
  const slabRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const rippleRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const orbitDropsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const centerOrbRef = useRef<HTMLDivElement | null>(null);
  const shockwaveRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Array<HTMLSpanElement | null>>([]);
  const shieldRef = useRef<HTMLDivElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const doorsRef = useRef<HTMLDivElement | null>(null);
  const doorLeftRef = useRef<HTMLDivElement | null>(null);
  const doorRightRef = useRef<HTMLDivElement | null>(null);
  const grantedRef = useRef<HTMLDivElement | null>(null);

  const verifyLockRef = useRef(false);
  const activeTlRef = useRef<gsap.core.Timeline | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener?.("change", syncMotion);

    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    inputRefs.current[0]?.focus();

    const ctx = gsap.context(() => {
      if (mq.matches) return;
      const shards = pageRef.current?.querySelectorAll("[data-vault-shard]");
      const reveals = pageRef.current?.querySelectorAll("[data-vault-reveal]");
      const tl = gsap.timeline();
      if (shards?.length) {
        tl.fromTo(
          shards,
          { opacity: 0, scale: 0.72, y: 24 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: VAULT_TIMINGS.intro.shardDuration,
            stagger: VAULT_TIMINGS.intro.shardStagger,
            ease: VAULT_TIMINGS.intro.ease,
          }
        );
      }
      if (reveals?.length) {
        tl.fromTo(
          reveals,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: VAULT_TIMINGS.intro.contentDuration,
            stagger: VAULT_TIMINGS.intro.contentStagger,
            ease: VAULT_TIMINGS.intro.ease,
          },
          "-=0.4"
        );
      }
    }, pageRef);

    return () => {
      mq.removeEventListener?.("change", syncMotion);
      window.clearInterval(timer);
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      activeTlRef.current?.kill();
      ctx.revert();
    };
  }, []);

  const remainingExpirySec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const remainingResendSec = Math.max(0, Math.ceil((resendAtMs - nowMs) / 1000));
  const isExpired = !isDemo && remainingExpirySec <= 0;

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || e.pointerType === "touch" || !pageRef.current || !slabRef.current) return;
    const rect = slabRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pageRef.current.style.setProperty("--tilt-y", `${(nx * 6).toFixed(2)}deg`);
    pageRef.current.style.setProperty("--tilt-x", `${(-ny * 6).toFixed(2)}deg`);
    pageRef.current.style.setProperty("--spec-x", `${((nx + 0.5) * 100).toFixed(1)}%`);
    pageRef.current.style.setProperty("--spec-y", `${((ny + 0.5) * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    if (!pageRef.current) return;
    pageRef.current.style.setProperty("--tilt-x", "0deg");
    pageRef.current.style.setProperty("--tilt-y", "0deg");
  }

  function animateDigitDrop(index: number) {
    if (reducedMotion) return;
    const slot = slotRefs.current[index];
    const ripple = rippleRefs.current[index];
    if (slot) {
      gsap.fromTo(
        slot,
        { y: -10, scaleY: 1.12, scaleX: 0.92 },
        { y: 0, scaleY: 1, scaleX: 1, duration: VAULT_TIMINGS.digit.dropDuration, ease: VAULT_TIMINGS.digit.dropEase }
      );
    }
    if (ripple) {
      gsap.fromTo(
        ripple,
        { opacity: 0.75, scale: 0.88 },
        { opacity: 0, scale: 1.18, duration: VAULT_TIMINGS.digit.rippleDuration, ease: "power2.out" }
      );
    }
    if (beamRef.current && index < 5) {
      gsap.fromTo(
        beamRef.current,
        { opacity: 0.9, xPercent: index * 116 },
        {
          opacity: 0,
          xPercent: (index + 1) * 116,
          duration: VAULT_TIMINGS.digit.beamDuration,
          ease: "power2.out",
        }
      );
    }
  }

  function startOrbitAnimation() {
    if (reducedMotion) return;
    activeTlRef.current?.kill();
    const drops = orbitDropsRef.current.filter(Boolean) as HTMLSpanElement[];
    const orb = centerOrbRef.current;
    const tl = gsap.timeline();
    drops.forEach((drop, idx) => {
      const angle = (idx / 6) * Math.PI * 2;
      tl.fromTo(
        drop,
        { opacity: 0, x: Math.cos(angle) * 74, y: Math.sin(angle) * 24, scale: 0.8 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: VAULT_TIMINGS.verify.orbitConvergeDuration,
          ease: "power2.inOut",
        },
        0
      );
    });
    if (orb) {
      tl.set(orb, { background: "radial-gradient(circle at 35% 30%, #e0f2fe, #22d3ee 45%, #8b5cf6)" });
      tl.to(orb, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.7)" }, "-=0.2");
      tl.to(orb, {
        scale: 1.16,
        duration: VAULT_TIMINGS.verify.heartbeatDuration,
        yoyo: true,
        repeat: VAULT_TIMINGS.verify.heartbeatRepeat,
        ease: "sine.inOut",
      });
    }
    activeTlRef.current = tl;
  }

  function playSuccessSequence(onFinished?: () => void) {
    setStatusKind("success");
    setStatusText(isDemo ? copy.demoGrantedSub : copy.accessSub);

    if (reducedMotion) {
      if (shieldRef.current) gsap.set(shieldRef.current, { opacity: 1, scale: 1 });
      if (grantedRef.current) gsap.set(grantedRef.current, { opacity: 1 });
      if (onFinished) {
        autoTimerRef.current = window.setTimeout(onFinished, 600);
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

    const drops = orbitDropsRef.current.filter(Boolean) as HTMLSpanElement[];
    const particles = particlesRef.current.filter(Boolean) as HTMLSpanElement[];
    tl.to(drops, { opacity: 0, duration: 0.2 }, 0);

    if (centerOrbRef.current) {
      tl.to(centerOrbRef.current, {
        scale: 0.35,
        duration: VAULT_TIMINGS.success.compressDuration,
        ease: "power2.in",
      });
      tl.set(centerOrbRef.current, { opacity: 0 });
    }

    if (shockwaveRef.current) {
      tl.fromTo(
        shockwaveRef.current,
        { opacity: 0.9, scale: 0.4 },
        { opacity: 0, scale: 2.8, duration: VAULT_TIMINGS.success.shockwaveDuration, ease: "power2.out" },
        "-=0.1"
      );
    }

    particles.forEach((p, idx) => {
      const angle = (idx / particles.length) * Math.PI * 2;
      const dist = 54 + (idx % 3) * 18;
      tl.fromTo(
        p,
        { opacity: 1, x: 0, y: 0, scale: 1, background: "#34d399" },
        {
          opacity: 0,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist * 0.65,
          scale: 0.3,
          duration: VAULT_TIMINGS.success.particleBurstDuration,
          ease: "power3.out",
        },
        "<"
      );
    });

    if (shieldRef.current) {
      tl.fromTo(
        shieldRef.current,
        { opacity: 0, scale: 0.45 },
        { opacity: 1, scale: 1, duration: VAULT_TIMINGS.success.shieldRevealDuration, ease: "back.out(1.7)" },
        "-=0.35"
      );
    }

    if (checkPathRef.current) {
      const len = checkPathRef.current.getTotalLength?.() || 36;
      tl.fromTo(
        checkPathRef.current,
        { strokeDasharray: len, strokeDashoffset: len },
        { strokeDashoffset: 0, duration: VAULT_TIMINGS.success.checkDrawDuration, ease: "power2.out" },
        "-=0.2"
      );
    }

    if (doorsRef.current && doorLeftRef.current && doorRightRef.current && grantedRef.current) {
      tl.set(doorsRef.current, { opacity: 1 });
      tl.fromTo(doorLeftRef.current, { xPercent: 0 }, { xPercent: -102, duration: VAULT_TIMINGS.success.doorsOpenDuration, ease: "power3.inOut" });
      tl.fromTo(doorRightRef.current, { xPercent: 0 }, { xPercent: 102, duration: VAULT_TIMINGS.success.doorsOpenDuration, ease: "power3.inOut" }, "<");
      tl.fromTo(grantedRef.current, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.45, ease: "power2.out" }, "-=0.55");
    }

    activeTlRef.current = tl;
  }

  function playErrorSequence(message: string) {
    setStatusKind("error");
    setStatusText(message);
    setDigits(["", "", "", "", "", ""]);

    if (reducedMotion) {
      inputRefs.current[0]?.focus();
      return;
    }

    activeTlRef.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        inputRefs.current[0]?.focus();
      },
    });
    const particles = particlesRef.current.filter(Boolean) as HTMLSpanElement[];
    const drops = orbitDropsRef.current.filter(Boolean) as HTMLSpanElement[];
    tl.to(drops, { opacity: 0, duration: 0.15 }, 0);

    if (centerOrbRef.current) {
      tl.set(centerOrbRef.current, {
        background: "radial-gradient(circle at 35% 30%, #ffe4e6, #fb7185 55%, #be123c)",
      });
      tl.to(centerOrbRef.current, {
        scale: 1.25,
        opacity: 1,
        duration: VAULT_TIMINGS.error.coralFlashDuration,
      });
      tl.to(centerOrbRef.current, { scale: 0.2, opacity: 0, duration: 0.2 });
    }

    particles.forEach((p, idx) => {
      const angle = (idx / particles.length) * Math.PI * 2;
      tl.fromTo(
        p,
        { opacity: 1, x: 0, y: 0, scale: 1, background: "#fb7185" },
        {
          opacity: 0,
          x: Math.cos(angle) * 65,
          y: 38 + Math.sin(angle) * 20,
          scale: 0.25,
          duration: VAULT_TIMINGS.error.shatterDuration,
          ease: "power2.out",
        },
        "<"
      );
    });

    const slots = slotRefs.current.filter(Boolean) as HTMLDivElement[];
    tl.fromTo(
      slots,
      { x: -6 },
      {
        x: 0,
        duration: VAULT_TIMINGS.error.slotRecoveryDuration,
        stagger: 0.03,
        ease: VAULT_TIMINGS.error.recoveryEase,
      },
      "-=0.35"
    );

    activeTlRef.current = tl;
  }

  function resetDemoStage() {
    activeTlRef.current?.kill();
    if (doorsRef.current) gsap.set(doorsRef.current, { opacity: 0 });
    if (doorLeftRef.current) gsap.set(doorLeftRef.current, { xPercent: 0 });
    if (doorRightRef.current) gsap.set(doorRightRef.current, { xPercent: 0 });
    if (grantedRef.current) gsap.set(grantedRef.current, { opacity: 0 });
    if (shieldRef.current) gsap.set(shieldRef.current, { opacity: 0, scale: 0.5 });
    setStatusKind("idle");
    setStatusText("");
  }

  function handleDigitChange(index: number, rawValue: string) {
    if (isVerifying) return;
    if (isDemo && statusKind === "success") resetDemoStage();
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
        animateDigitDrop(index + i);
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
    animateDigitDrop(index);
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
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
      animateDigitDrop(i);
    }
    setDigits(next);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  }

  async function executeVerification(otpOverride?: string) {
    if (isVerifying || verifyLockRef.current) return;
    const otp = (otpOverride ?? digits.join("")).trim();
    if (!/^\d{6}$/.test(otp)) {
      playErrorSequence(copy.incomplete);
      return;
    }

    verifyLockRef.current = true;
    setIsVerifying(true);
    setStatusKind("info");
    setStatusText(copy.verifying);
    startOrbitAnimation();

    if (isDemo) {
      window.setTimeout(() => {
        if (otp === "123456") {
          playSuccessSequence(() => {
            verifyLockRef.current = false;
            setIsVerifying(false);
          });
        } else {
          playErrorSequence(copy.demoBadOtp);
          verifyLockRef.current = false;
          setIsVerifying(false);
        }
      }, 950);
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
        playErrorSequence(data.error || copy.networkError);
        return;
      }

      const authResult = await signIn("credentials", {
        email: data.email,
        otpExchangeToken: data.exchangeToken,
        redirect: false,
      });

      if (!authResult || authResult.error) {
        playErrorSequence(copy.networkError);
        return;
      }

      navigating = true;
      const destination = nextPath && nextPath.startsWith("/admin") ? nextPath : "/admin";
      playSuccessSequence(() => {
        window.location.assign(destination);
      });
    } catch {
      playErrorSequence(copy.networkError);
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
    let step = 0;
    const typeNext = () => {
      if (step < 6) {
        const idx = step;
        setDigits((prev) => {
          const next = [...prev];
          next[idx] = sample[idx];
          return next;
        });
        animateDigitDrop(idx);
        step += 1;
        autoTimerRef.current = window.setTimeout(typeNext, VAULT_TIMINGS.demo.autoTypeDelayMs);
      } else {
        autoTimerRef.current = window.setTimeout(() => {
          void executeVerification(sample);
        }, 250);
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
      <div className={styles.auroraCyan} aria-hidden="true" />
      <div className={styles.auroraViolet} aria-hidden="true" />
      <div className={styles.filmGrain} aria-hidden="true" />

      <svg className={styles.svgDefs} aria-hidden="true">
        <defs>
          <filter id="vault-gooey">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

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
          <div className={styles.shardLayer} aria-hidden="true">
            <span data-vault-shard className={`${styles.shard} ${styles.shardTL}`} />
            <span data-vault-shard className={`${styles.shard} ${styles.shardTR}`} />
            <span data-vault-shard className={`${styles.shard} ${styles.shardBL}`} />
            <span data-vault-shard className={`${styles.shard} ${styles.shardBR}`} />
          </div>

          <section className={styles.glassSlab} aria-label={copy.title}>
            <div className={styles.specular} aria-hidden="true" />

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

            <div className={styles.orbStage} aria-hidden="true">
              <div className={styles.gooCluster}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    ref={(el) => {
                      orbitDropsRef.current[i] = el;
                    }}
                    className={styles.orbitDrop}
                  />
                ))}
                <div ref={centerOrbRef} className={styles.centerOrb} />
              </div>

              <div ref={shockwaveRef} className={styles.shockwave} />

              <div className={styles.particles}>
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    ref={(el) => {
                      particlesRef.current[i] = el;
                    }}
                    className={styles.particle}
                  />
                ))}
              </div>

              <div ref={shieldRef} className={styles.shieldWrap}>
                <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path ref={checkPathRef} d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate data-vault-reveal>
              <div className={styles.slotsWrap}>
                <div ref={beamRef} className={styles.beam} aria-hidden="true" />
                <div className={styles.otpGrid} role="group" aria-label={copy.codeLabel}>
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
                        className={`${styles.digitInput} ${digit ? styles.digitFilled : ""}`}
                        value={digit}
                        onChange={(e) => handleDigitChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        onPaste={handlePaste}
                        disabled={isVerifying}
                      />
                      <span
                        ref={(el) => {
                          rippleRefs.current[index] = el;
                        }}
                        className={styles.slotRipple}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {statusKind !== "idle" && statusText ? (
                <div
                  className={`${styles.statusBanner} ${
                    statusKind === "error"
                      ? styles.statusError
                      : statusKind === "success"
                        ? styles.statusSuccess
                        : styles.statusInfo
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

              <div className={styles.actionsRow}>
                {!isDemo ? (
                  <button
                    type="button"
                    className={styles.resendBtn}
                    disabled={isResending || remainingResendSec > 0}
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
                    onClick={resetDemoStage}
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
                className={styles.verifyBtn}
                disabled={isVerifying || isExpired}
              >
                {isVerifying ? copy.verifying : copy.verify}
              </button>
            </form>

            <div ref={doorsRef} className={styles.vaultDoors} aria-hidden="true">
              <div ref={doorLeftRef} className={styles.doorLeft} />
              <div ref={doorRightRef} className={styles.doorRight} />
            </div>

            <div ref={grantedRef} className={styles.accessGranted} aria-hidden={statusKind !== "success"}>
              <CheckCircle2 size={36} color="#34d399" aria-hidden="true" />
              <h2>{copy.accessGranted}</h2>
              <p>{isDemo ? copy.demoGrantedSub : copy.accessSub}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
