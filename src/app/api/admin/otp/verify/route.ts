import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  ADMIN_OTP_PENDING_COOKIE,
  verifyAdminOtpChallenge,
} from "@/lib/admin-otp";
import {
  checkAdminOtpRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";

const verifySchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, "Please enter a 6-digit verification code."),
});

export async function POST(req: NextRequest) {
  const pendingToken = req.cookies.get(ADMIN_OTP_PENDING_COOKIE)?.value || "";
  if (!pendingToken) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_OR_EXPIRED",
        error: "Your verification session has expired. Please sign in again.",
      },
      { status: 401 }
    );
  }

  const ipHash = hashClientIdentifier(getClientIp(req.headers));
  const tokenHashKey = hashClientIdentifier(pendingToken);
  const rateCheck = await checkAdminOtpRateLimit({
    scope: "verify",
    ipHash,
    accountKey: tokenHashKey,
    limit: 12,
    windowMs: 10 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    logSecurityEvent({
      action: "admin.otp_verify",
      outcome: "DENIED",
      detail: "rate_limited",
    });
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        error: "Too many verification attempts. Please wait and try again.",
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_OTP",
        error: "Please enter a valid 6-digit verification code.",
      },
      { status: 400 }
    );
  }

  const result = await verifyAdminOtpChallenge({
    pendingToken,
    otp: parsed.data.otp,
  });

  if (!result.ok) {
    const status = result.code === "TOO_MANY_ATTEMPTS" ? 429 : 401;
    const response = NextResponse.json(
      { ok: false, code: result.code, error: result.message },
      { status }
    );
    if (result.code === "TOO_MANY_ATTEMPTS" || result.code === "INVALID_OR_EXPIRED") {
      response.cookies.delete(ADMIN_OTP_PENDING_COOKIE);
    }
    return response;
  }

  const response = NextResponse.json({
    ok: true,
    email: result.email,
    exchangeToken: result.exchangeToken,
  });
  response.cookies.delete(ADMIN_OTP_PENDING_COOKIE);
  return response;
}
