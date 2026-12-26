import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_OTP_PENDING_COOKIE,
  resendAdminOtpChallenge,
} from "@/lib/admin-otp";
import {
  checkAdminOtpRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  const pendingToken = req.cookies.get(ADMIN_OTP_PENDING_COOKIE)?.value || "";
  if (!pendingToken) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_CHALLENGE",
        error: "Your verification session has expired. Please sign in again.",
      },
      { status: 401 }
    );
  }

  const ipHash = hashClientIdentifier(getClientIp(req.headers));
  const tokenHashKey = hashClientIdentifier(pendingToken);
  const rateCheck = await checkAdminOtpRateLimit({
    scope: "resend",
    ipHash,
    accountKey: tokenHashKey,
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    logSecurityEvent({
      action: "admin.otp_resend",
      outcome: "DENIED",
      detail: "rate_limited",
    });
    return NextResponse.json(
      { ok: false, error: "Too many resend requests. Please try again later." },
      { status: 429 }
    );
  }

  const result = await resendAdminOtpChallenge({ pendingToken, ipHash });

  if (!result.ok) {
    const status =
      result.code === "COOLDOWN_ACTIVE"
        ? 429
        : result.code === "SMTP_FAILED"
          ? 503
          : 401;
    const response = NextResponse.json(
      {
        ok: false,
        code: result.code,
        retryAfterSeconds: result.retryAfterSeconds,
        error: result.message,
      },
      { status }
    );
    if (result.code === "INVALID_CHALLENGE") {
      response.cookies.delete(ADMIN_OTP_PENDING_COOKIE);
    }
    return response;
  }

  return NextResponse.json({
    ok: true,
    maskedEmail: result.maskedEmail,
    expiresAt: result.expiresAt,
    resendAvailableAt: result.resendAvailableAt,
  });
}
