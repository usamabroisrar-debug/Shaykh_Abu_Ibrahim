import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";
import {
  checkRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";
import { resetUserPassword } from "@/services/auth/auth.service";

const resetPasswordSchema = z.object({
  token: z.string().trim().min(32),
  password: z.string().min(8).max(128),
});

export default async function handler(
  request: NextApiRequest,
  response: NextApiResponse
) {
  if (request.method !== "POST") {
    return response.status(405).json({ message: "Method not allowed." });
  }

  const clientHash = hashClientIdentifier(
    getClientIp(request.headers, request.socket?.remoteAddress)
  );
  const rateCheck = await checkRateLimit(`reset-password:${clientHash}`, 10, 15 * 60 * 1000);

  if (!rateCheck.allowed) {
    response.setHeader("Retry-After", String(rateCheck.retryAfterSeconds));
    return response.status(429).json({
      message: "Too many attempts. Please try again later.",
    });
  }

  try {
    const parsed = resetPasswordSchema.safeParse(request.body);

    if (!parsed.success) {
      return response.status(400).json({
        message: "Please provide a valid reset token and password (minimum 8 characters).",
      });
    }

    await resetUserPassword(parsed.data.token, parsed.data.password);

    logSecurityEvent({
      action: "auth.reset_password",
      outcome: "SUCCESS",
    });

    return response.status(200).json({
      message: "Password updated successfully.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RESET_TOKEN") {
      logSecurityEvent({
        action: "auth.reset_password",
        outcome: "DENIED",
        detail: "invalid_or_expired_token",
      });

      return response.status(400).json({
        message: "This reset token is invalid or has expired.",
      });
    }

    return response.status(500).json({
      message: "Password reset failed.",
    });
  }
}
