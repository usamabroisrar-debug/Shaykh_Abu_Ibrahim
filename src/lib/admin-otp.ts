import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendAdminOtpEmail } from "@/lib/mailer";
import { logSecurityEvent } from "@/lib/security";

export const ADMIN_OTP_PENDING_COOKIE = "sai_admin_otp_pending";
export const OTP_EXPIRY_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;

export function requiresAdminOtp(role?: string | null): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

function getHmacKey(): string {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET is required for Admin OTP security.");
  }
  return secret;
}

export function hashOtpValue(challengeSalt: string, otp: string): string {
  return createHmac("sha256", getHmacKey())
    .update(`admin-otp-v1:${challengeSalt}:${otp}`)
    .digest("hex");
}

export function hashOtpToken(token: string, purpose: "pending" | "exchange"): string {
  return createHmac("sha256", getHmacKey())
    .update(`admin-token-v1:${purpose}:${token}`)
    .digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

export function generateNumericOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}

export async function createAndSendAdminOtpChallenge(input: {
  userId: string;
  email: string;
  name?: string | null;
  role: string;
  ipHash?: string;
}): Promise<
  | {
      ok: true;
      pendingToken: string;
      maskedEmail: string;
      expiresAt: string;
      resendAvailableAt: string;
    }
  | {
      ok: false;
      reason: "SMTP_NOT_CONFIGURED" | "SMTP_DELIVERY_FAILED";
    }
> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS);

  const otp = generateNumericOtp();
  const pendingToken = randomBytes(32).toString("hex");
  const pendingTokenHash = hashOtpToken(pendingToken, "pending");
  const otpHash = hashOtpValue(pendingTokenHash, otp);

  const challenge = await prisma.$transaction(async (tx) => {
    await tx.adminOtpChallenge.updateMany({
      where: {
        userId: input.userId,
        invalidatedAt: null,
        consumedAt: null,
      },
      data: {
        invalidatedAt: now,
      },
    });

    return tx.adminOtpChallenge.create({
      data: {
        userId: input.userId,
        email: input.email.toLowerCase(),
        otpHash,
        pendingTokenHash,
        expiresAt,
        ipHash: input.ipHash || null,
      },
      select: { id: true },
    });
  });

  logSecurityEvent({
    action: "admin.otp_generated",
    outcome: "SUCCESS",
    actorId: input.userId,
    actorRole: input.role,
    targetType: "admin_otp_challenge",
    targetId: challenge.id,
  });

  const delivery = await sendAdminOtpEmail({
    to: input.email,
    name: input.name,
    otp,
    expiresMinutes: 5,
  });

  if (!delivery.delivered) {
    await prisma.adminOtpChallenge.update({
      where: { id: challenge.id },
      data: { invalidatedAt: new Date() },
    });
    logSecurityEvent({
      action: "admin.otp_email",
      outcome: "ERROR",
      actorId: input.userId,
      actorRole: input.role,
      targetType: "admin_otp_challenge",
      targetId: challenge.id,
      detail: delivery.reason,
    });
    return { ok: false, reason: delivery.reason || "SMTP_DELIVERY_FAILED" };
  }

  logSecurityEvent({
    action: "admin.otp_email",
    outcome: "SUCCESS",
    actorId: input.userId,
    actorRole: input.role,
    targetType: "admin_otp_challenge",
    targetId: challenge.id,
  });

  return {
    ok: true,
    pendingToken,
    maskedEmail: maskEmailAddress(delivery.recipient || input.email),
    expiresAt: expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
  };
}

export async function getPendingAdminOtpStatus(pendingToken: string) {
  if (!pendingToken) return null;
  const pendingTokenHash = hashOtpToken(pendingToken, "pending");
  const challenge = await prisma.adminOtpChallenge.findUnique({
    where: { pendingTokenHash },
    select: {
      email: true,
      expiresAt: true,
      lastResentAt: true,
      createdAt: true,
      verifiedAt: true,
      consumedAt: true,
      invalidatedAt: true,
      failedAttempts: true,
    },
  });

  if (
    !challenge ||
    challenge.verifiedAt ||
    challenge.consumedAt ||
    challenge.invalidatedAt ||
    challenge.failedAttempts >= OTP_MAX_ATTEMPTS ||
    challenge.expiresAt.getTime() <= Date.now()
  ) {
    return null;
  }

  const lastSentAt = challenge.lastResentAt || challenge.createdAt;
  const resendAvailableAt = new Date(lastSentAt.getTime() + OTP_RESEND_COOLDOWN_MS);

  return {
    maskedEmail: maskEmailAddress(challenge.email),
    expiresAt: challenge.expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
  };
}

export async function resendAdminOtpChallenge(input: {
  pendingToken: string;
  ipHash?: string;
}): Promise<
  | {
      ok: true;
      maskedEmail: string;
      expiresAt: string;
      resendAvailableAt: string;
    }
  | {
      ok: false;
      code: "INVALID_CHALLENGE" | "COOLDOWN_ACTIVE" | "SMTP_FAILED";
      retryAfterSeconds?: number;
      message: string;
    }
> {
  if (!input.pendingToken) {
    return {
      ok: false,
      code: "INVALID_CHALLENGE",
      message: "Your verification session has expired. Please sign in again.",
    };
  }

  const pendingTokenHash = hashOtpToken(input.pendingToken, "pending");
  const existing = await prisma.adminOtpChallenge.findUnique({
    where: { pendingTokenHash },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  const now = new Date();
  if (
    !existing ||
    existing.verifiedAt ||
    existing.consumedAt ||
    existing.invalidatedAt ||
    existing.expiresAt.getTime() <= now.getTime() ||
    !requiresAdminOtp(existing.user.role)
  ) {
    return {
      ok: false,
      code: "INVALID_CHALLENGE",
      message: "Your verification session has expired. Please sign in again.",
    };
  }

  const lastSentAt = existing.lastResentAt || existing.createdAt;
  const elapsedMs = now.getTime() - lastSentAt.getTime();
  if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
    return {
      ok: false,
      code: "COOLDOWN_ACTIVE",
      retryAfterSeconds,
      message: `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
    };
  }

  const newOtp = generateNumericOtp();
  const newOtpHash = hashOtpValue(pendingTokenHash, newOtp);
  const newExpiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS);

  const updated = await prisma.adminOtpChallenge.updateMany({
    where: {
      id: existing.id,
      verifiedAt: null,
      consumedAt: null,
      invalidatedAt: null,
    },
    data: {
      otpHash: newOtpHash,
      expiresAt: newExpiresAt,
      failedAttempts: 0,
      resendCount: { increment: 1 },
      lastResentAt: now,
      ipHash: input.ipHash || existing.ipHash,
    },
  });

  if (updated.count !== 1) {
    return {
      ok: false,
      code: "INVALID_CHALLENGE",
      message: "Your verification session is no longer active. Please sign in again.",
    };
  }

  const delivery = await sendAdminOtpEmail({
    to: existing.email,
    name: existing.user.name,
    otp: newOtp,
    expiresMinutes: 5,
  });

  if (!delivery.delivered) {
    await prisma.adminOtpChallenge.update({
      where: { id: existing.id },
      data: { invalidatedAt: new Date() },
    });
    logSecurityEvent({
      action: "admin.otp_resend",
      outcome: "ERROR",
      actorId: existing.user.id,
      actorRole: existing.user.role,
      targetType: "admin_otp_challenge",
      targetId: existing.id,
      detail: delivery.reason,
    });
    return {
      ok: false,
      code: "SMTP_FAILED",
      message: "Unable to deliver verification email right now. Please try again later.",
    };
  }

  logSecurityEvent({
    action: "admin.otp_resend",
    outcome: "SUCCESS",
    actorId: existing.user.id,
    actorRole: existing.user.role,
    targetType: "admin_otp_challenge",
    targetId: existing.id,
  });

  return {
    ok: true,
    maskedEmail: maskEmailAddress(delivery.recipient || existing.email),
    expiresAt: newExpiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
  };
}

export async function verifyAdminOtpChallenge(input: {
  pendingToken: string;
  otp: string;
}): Promise<
  | {
      ok: true;
      email: string;
      exchangeToken: string;
      userId: string;
      role: string;
    }
  | {
      ok: false;
      code: "INVALID_OR_EXPIRED" | "INVALID_OTP" | "TOO_MANY_ATTEMPTS";
      message: string;
    }
> {
  const cleanOtp = input.otp.trim();
  if (!input.pendingToken || !/^\d{6}$/.test(cleanOtp)) {
    return {
      ok: false,
      code: "INVALID_OTP",
      message: "Please enter a valid 6-digit verification code.",
    };
  }

  const pendingTokenHash = hashOtpToken(input.pendingToken, "pending");
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const challenge = await tx.adminOtpChallenge.findUnique({
      where: { pendingTokenHash },
      include: {
        user: { select: { id: true, email: true, role: true } },
      },
    });

    if (
      !challenge ||
      challenge.verifiedAt ||
      challenge.consumedAt ||
      challenge.invalidatedAt ||
      !requiresAdminOtp(challenge.user.role)
    ) {
      return { status: "INVALID_OR_EXPIRED" as const };
    }

    if (challenge.expiresAt.getTime() <= now.getTime()) {
      await tx.adminOtpChallenge.updateMany({
        where: { id: challenge.id, invalidatedAt: null },
        data: { invalidatedAt: now },
      });
      return {
        status: "EXPIRED" as const,
        userId: challenge.user.id,
        role: challenge.user.role,
        challengeId: challenge.id,
      };
    }

    if (challenge.failedAttempts >= OTP_MAX_ATTEMPTS) {
      await tx.adminOtpChallenge.updateMany({
        where: { id: challenge.id, invalidatedAt: null },
        data: { invalidatedAt: now },
      });
      return {
        status: "TOO_MANY_ATTEMPTS" as const,
        userId: challenge.user.id,
        role: challenge.user.role,
        challengeId: challenge.id,
      };
    }

    const candidateHash = hashOtpValue(pendingTokenHash, cleanOtp);
    const matches = timingSafeHexEqual(candidateHash, challenge.otpHash);

    if (!matches) {
      const nextAttempts = challenge.failedAttempts + 1;
      await tx.adminOtpChallenge.updateMany({
        where: {
          id: challenge.id,
          verifiedAt: null,
          invalidatedAt: null,
          failedAttempts: challenge.failedAttempts,
        },
        data: {
          failedAttempts: { increment: 1 },
          ...(nextAttempts >= OTP_MAX_ATTEMPTS ? { invalidatedAt: now } : {}),
        },
      });
      return {
        status: nextAttempts >= OTP_MAX_ATTEMPTS ? ("TOO_MANY_ATTEMPTS" as const) : ("INVALID_OTP" as const),
        userId: challenge.user.id,
        role: challenge.user.role,
        challengeId: challenge.id,
      };
    }

    const exchangeToken = randomBytes(32).toString("hex");
    const exchangeTokenHash = hashOtpToken(exchangeToken, "exchange");

    const claimed = await tx.adminOtpChallenge.updateMany({
      where: {
        id: challenge.id,
        verifiedAt: null,
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: now },
        failedAttempts: { lt: OTP_MAX_ATTEMPTS },
      },
      data: {
        verifiedAt: now,
        exchangeTokenHash,
      },
    });

    if (claimed.count !== 1) {
      return { status: "INVALID_OR_EXPIRED" as const };
    }

    return {
      status: "VERIFIED" as const,
      email: challenge.user.email,
      exchangeToken,
      userId: challenge.user.id,
      role: challenge.user.role,
      challengeId: challenge.id,
    };
  });

  if (result.status === "VERIFIED") {
    logSecurityEvent({
      action: "admin.otp_verify",
      outcome: "SUCCESS",
      actorId: result.userId,
      actorRole: result.role,
      targetType: "admin_otp_challenge",
      targetId: result.challengeId,
    });
    return {
      ok: true,
      email: result.email,
      exchangeToken: result.exchangeToken,
      userId: result.userId,
      role: result.role,
    };
  }

  if (result.status === "EXPIRED") {
    logSecurityEvent({
      action: "admin.otp_expired",
      outcome: "DENIED",
      actorId: result.userId,
      actorRole: result.role,
      targetType: "admin_otp_challenge",
      targetId: result.challengeId,
    });
    return {
      ok: false,
      code: "INVALID_OR_EXPIRED",
      message: "This verification code has expired. Please request a new code or sign in again.",
    };
  }

  if (result.status === "TOO_MANY_ATTEMPTS") {
    logSecurityEvent({
      action: "admin.otp_verify",
      outcome: "DENIED",
      actorId: result.userId,
      actorRole: result.role,
      targetType: "admin_otp_challenge",
      targetId: result.challengeId,
      detail: "max_attempts_exceeded",
    });
    return {
      ok: false,
      code: "TOO_MANY_ATTEMPTS",
      message: "Too many incorrect attempts. Please sign in again to receive a new code.",
    };
  }

  if (result.status === "INVALID_OTP") {
    logSecurityEvent({
      action: "admin.otp_verify",
      outcome: "DENIED",
      actorId: result.userId,
      actorRole: result.role,
      targetType: "admin_otp_challenge",
      targetId: result.challengeId,
      detail: "invalid_otp",
    });
    return {
      ok: false,
      code: "INVALID_OTP",
      message: "The verification code is incorrect. Please check and try again.",
    };
  }

  logSecurityEvent({
    action: "admin.otp_verify",
    outcome: "DENIED",
    detail: "invalid_or_expired_challenge",
  });
  return {
    ok: false,
    code: "INVALID_OR_EXPIRED",
    message: "Your verification session is invalid or expired. Please sign in again.",
  };
}

export async function consumeAdminOtpExchangeToken(input: {
  email: string;
  exchangeToken: string;
}) {
  if (!input.email || !input.exchangeToken) return null;
  const exchangeTokenHash = hashOtpToken(input.exchangeToken, "exchange");
  const now = new Date();
  const normalizedEmail = input.email.trim().toLowerCase();

  return prisma.$transaction(async (tx) => {
    const challenge = await tx.adminOtpChallenge.findUnique({
      where: { exchangeTokenHash },
      include: {
        user: {
          include: {
            studentProfile: { select: { guardianName: true, timezone: true } },
            teacherProfile: { select: { bio: true } },
          },
        },
      },
    });

    if (
      !challenge ||
      !challenge.verifiedAt ||
      challenge.consumedAt ||
      challenge.invalidatedAt ||
      challenge.expiresAt.getTime() <= now.getTime() ||
      challenge.user.email.toLowerCase() !== normalizedEmail ||
      !requiresAdminOtp(challenge.user.role)
    ) {
      return null;
    }

    const claimed = await tx.adminOtpChallenge.updateMany({
      where: {
        id: challenge.id,
        verifiedAt: { not: null },
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        consumedAt: now,
      },
    });

    if (claimed.count !== 1) {
      return null;
    }

    return challenge.user;
  });
}
