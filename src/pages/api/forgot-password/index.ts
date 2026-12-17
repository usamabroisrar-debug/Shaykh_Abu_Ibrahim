import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";
import {
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
} from "@/lib/mailer";
import {
  checkRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";
import { createPasswordResetToken } from "@/services/auth/auth.service";

const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
});

const GENERIC_RESET_MESSAGE =
  "If an account exists for this email, a password reset link will be sent shortly.";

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
  const rateCheck = await checkRateLimit(`forgot-password:${clientHash}`, 5, 15 * 60 * 1000);

  if (!rateCheck.allowed) {
    response.setHeader("Retry-After", String(rateCheck.retryAfterSeconds));
    return response.status(429).json({
      message: "Too many password reset requests. Please try again later.",
    });
  }

  if (!isPasswordResetEmailConfigured()) {
    logSecurityEvent({
      action: "auth.forgot_password",
      outcome: "ERROR",
      detail: "email_provider_not_configured",
    });
    return response.status(503).json({
      message:
        "Password reset email service is not configured yet. Please contact the academy administrator.",
    });
  }

  try {
    const parsed = forgotPasswordSchema.safeParse(request.body);

    if (!parsed.success) {
      return response.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const result = await createPasswordResetToken(parsed.data.email);

    if (result) {
      const delivery = await sendPasswordResetEmail({
        to: result.email,
        name: result.name,
        rawToken: result.rawToken,
      });

      if (!delivery.delivered) {
        logSecurityEvent({
          action: "auth.forgot_password",
          outcome: "ERROR",
          detail: delivery.reason || "email_delivery_failed",
        });
        return response.status(503).json({
          message:
            "Password reset email could not be delivered right now. Please try again later.",
        });
      }

      logSecurityEvent({
        action: "auth.forgot_password",
        outcome: "SUCCESS",
      });
    }

    return response.status(200).json({
      message: GENERIC_RESET_MESSAGE,
    });
  } catch {
    return response.status(500).json({
      message: "Password reset could not be started.",
    });
  }
}
