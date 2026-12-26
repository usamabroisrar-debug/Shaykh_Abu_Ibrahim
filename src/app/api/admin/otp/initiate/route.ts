import { compare } from "bcrypt";
import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_OTP_PENDING_COOKIE,
  createAndSendAdminOtpChallenge,
  requiresAdminOtp,
} from "@/lib/admin-otp";
import { loginSchema } from "@/schemas/auth.schema";
import {
  checkAdminOtpRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";
import { getUserByEmail } from "@/services/auth/auth.service";

function isHttpsRequest(req: NextRequest): boolean {
  const url = process.env.NEXTAUTH_URL;
  if (url) return url.startsWith("https://");
  return req.nextUrl.protocol === "https:" || process.env.NODE_ENV === "production";
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Incorrect email or password. Please try again." },
      { status: 401 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const password = parsed.data.password;
  const ipHash = hashClientIdentifier(getClientIp(req.headers));

  const rateCheck = await checkAdminOtpRateLimit({
    scope: "init",
    ipHash,
    accountKey: hashClientIdentifier(email),
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rateCheck.allowed) {
    logSecurityEvent({
      action: "admin.login_attempt",
      outcome: "DENIED",
      detail: "rate_limited",
    });
    return NextResponse.json(
      { ok: false, error: "Too many login attempts. Please try again later." },
      { status: 429 }
    );
  }

  const user = await getUserByEmail(email).catch(() => null);
  if (!user?.password) {
    logSecurityEvent({
      action: "admin.login_attempt",
      outcome: "DENIED",
      detail: "invalid_credentials",
    });
    return NextResponse.json(
      { ok: false, error: "Incorrect email or password. Please try again." },
      { status: 401 }
    );
  }

  const passwordMatches = await compare(password, user.password);
  if (!passwordMatches) {
    logSecurityEvent({
      action: "admin.password_check",
      outcome: "DENIED",
      actorId: user.id,
      actorRole: user.role,
    });
    return NextResponse.json(
      { ok: false, error: "Incorrect email or password. Please try again." },
      { status: 401 }
    );
  }

  if (!requiresAdminOtp(user.role)) {
    return NextResponse.json({ ok: true, requiresOtp: false });
  }

  logSecurityEvent({
    action: "admin.password_check",
    outcome: "SUCCESS",
    actorId: user.id,
    actorRole: user.role,
  });

  const challenge = await createAndSendAdminOtpChallenge({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    ipHash,
  });

  if (!challenge.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Unable to send verification code to your administrator email right now. Please contact support or verify SMTP settings.",
      },
      { status: 503 }
    );
  }

  const response = NextResponse.json({
    ok: true,
    requiresOtp: true,
    maskedEmail: challenge.maskedEmail,
    expiresAt: challenge.expiresAt,
    resendAvailableAt: challenge.resendAvailableAt,
  });

  response.cookies.set(ADMIN_OTP_PENDING_COOKIE, challenge.pendingToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 5 * 60,
  });

  return response;
}
