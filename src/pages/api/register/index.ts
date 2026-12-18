import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";
import {
  checkRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";
import { registerUser } from "@/services/auth/auth.service";

const optionalText = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().optional()
);

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128).optional(),
    role: z.enum(["STUDENT", "TEACHER"]).default("STUDENT"),
    phone: optionalText,
    guardianName: optionalText,
    guardianPhone: optionalText,
    timezone: optionalText,
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.password === data.confirmPassword,
    {
      message: "Passwords do not match.",
      path: ["confirmPassword"],
    }
  );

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
  const rateCheck = await checkRateLimit(`register:${clientHash}`, 10, 15 * 60 * 1000);

  if (!rateCheck.allowed) {
    response.setHeader("Retry-After", String(rateCheck.retryAfterSeconds));
    return response.status(429).json({
      message: "Too many registration attempts. Please try again later.",
    });
  }

  try {
    const requestedRole =
      typeof request.body?.role === "string" ? request.body.role.trim().toUpperCase() : undefined;

    if (requestedRole && requestedRole !== "STUDENT" && requestedRole !== "TEACHER") {
      logSecurityEvent({
        action: "auth.register",
        outcome: "DENIED",
        detail: `forbidden_role_${requestedRole}`,
      });

      return response.status(403).json({
        message: "Public registration is only available for students and teachers.",
      });
    }

    const parsed = registerSchema.safeParse(request.body);

    if (!parsed.success) {
      return response.status(400).json({
        message: "Please provide valid registration details.",
        errors: parsed.error.flatten(),
      });
    }

    const user = await registerUser(parsed.data);

    logSecurityEvent({
      action: "auth.register",
      outcome: "SUCCESS",
      actorId: user.id,
      actorRole: user.role,
    });

    return response.status(201).json({
      message: "Account created successfully.",
      user,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "USER_ALREADY_EXISTS") {
      return response.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    if (error instanceof Error && error.message === "FORBIDDEN_ROLE") {
      return response.status(403).json({
        message: "Public registration is only available for students and teachers.",
      });
    }

    return response.status(500).json({
      message: "Registration could not be completed right now.",
    });
  }
}
