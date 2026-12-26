import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_OTP_PENDING_COOKIE,
  getPendingAdminOtpStatus,
} from "@/lib/admin-otp";

export async function GET(req: NextRequest) {
  const pendingToken = req.cookies.get(ADMIN_OTP_PENDING_COOKIE)?.value || "";
  if (!pendingToken) {
    return NextResponse.json({ active: false });
  }

  const status = await getPendingAdminOtpStatus(pendingToken);
  if (!status) {
    const response = NextResponse.json({ active: false });
    response.cookies.delete(ADMIN_OTP_PENDING_COOKIE);
    return response;
  }

  return NextResponse.json({
    active: true,
    maskedEmail: status.maskedEmail,
    expiresAt: status.expiresAt,
    resendAvailableAt: status.resendAvailableAt,
  });
}
