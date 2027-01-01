import nodemailer from "nodemailer";
import { getSiteUrl } from "@/lib/site-url";

export function isPreviewEmailRecipientAllowed(rawEmail: string): boolean {
  if (process.env.VERCEL_ENV !== "preview") {
    return true;
  }

  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  const allowed = new Set<string>();
  const adminSecurity = process.env.ADMIN_SECURITY_EMAIL?.trim().toLowerCase();
  const smtpUser = process.env.SMTP_USER?.trim().toLowerCase();
  if (adminSecurity) allowed.add(adminSecurity);
  if (smtpUser) allowed.add(smtpUser);

  const extra = process.env.PREVIEW_EMAIL_ALLOWLIST?.trim();
  if (extra) {
    for (const entry of extra.split(",")) {
      const cleaned = entry.trim().toLowerCase();
      if (cleaned) allowed.add(cleaned);
    }
  }

  if (allowed.size === 0) {
    return false;
  }

  return allowed.has(normalized);
}

export function isPasswordResetEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendPasswordResetEmail(input: {
  to: string;
  name?: string | null;
  rawToken: string;
}): Promise<{ delivered: boolean; reason?: "RESEND_NOT_CONFIGURED" | "RESEND_DELIVERY_FAILED" | "PREVIEW_RECIPIENT_BLOCKED" }> {
  if (!isPreviewEmailRecipientAllowed(input.to)) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "preview_recipient_blocked",
        channel: "password_reset",
      })
    );
    return { delivered: false, reason: "PREVIEW_RECIPIENT_BLOCKED" };
  }
  const baseUrl = getSiteUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(input.rawToken)}`;
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || "Shaykh Abu Ibrahim <noreply@shaykhabuibrahim.com>";

  if (!resendApiKey) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "password_reset_email_skipped",
        reason: "RESEND_API_KEY is not configured",
      })
    );
    return { delivered: false, reason: "RESEND_NOT_CONFIGURED" };
  }

  const greetingName = input.name?.trim() || "Learner";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject: "Reset your Shaykh Abu Ibrahim password",
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
            <h2>Password Reset Request</h2>
            <p>Assalamu Alaikum ${greetingName},</p>
            <p>We received a request to reset your password for your Shaykh Abu Ibrahim account.</p>
            <p>
              <a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#0f5132;color:#ffffff;text-decoration:none;border-radius:6px;">
                Reset Password
              </a>
            </p>
            <p>This link expires in 30 minutes and can only be used once. If you did not request this, you can safely ignore this email.</p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          scope: "mailer",
          event: "password_reset_email_failed",
          status: response.status,
        })
      );
      return { delivered: false, reason: "RESEND_DELIVERY_FAILED" };
    }

    return { delivered: true };
  } catch {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "password_reset_email_failed",
        reason: "network_or_transport_error",
      })
    );
    return { delivered: false, reason: "RESEND_DELIVERY_FAILED" };
  }
}

export function isAdminOtpSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 0);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD?.trim();
  return Boolean(host && Number.isFinite(port) && port > 0 && user && pass);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildAdminOtpEmailTemplate(input: {
  name?: string | null;
  otp: string;
  expiresMinutes: number;
}) {
  const safeName = escapeHtml(input.name?.trim() || "Administrator");
  const safeOtp = escapeHtml(input.otp);
  const mins = input.expiresMinutes;

  const subject = "Admin Verification Code — Al-Shaikh Abu Ibrahim Israr Ahmed";
  const text = [
    "Al-Shaikh Abu Ibrahim Israr Ahmed — Admin Security Verification",
    "",
    `Assalamu Alaikum ${input.name?.trim() || "Administrator"},`,
    "",
    `Your one-time verification code for Admin Panel sign-in is: ${input.otp}`,
    `This code expires in ${mins} minutes and can only be used once.`,
    "",
    "SECURITY WARNING: If you did not initiate this login attempt, do not share this code with anyone and immediately secure or reset your administrator password.",
  ].join("\n");

  const html = `
    <div style="background:#faf9f4;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#111827;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
        <div style="background:#064e3b;padding:18px 24px;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#f3d27a;font-weight:700;">
            Admin Security Verification
          </div>
          <h1 style="margin:6px 0 0;font-size:18px;font-weight:700;">
            Al-Shaikh Abu Ibrahim Israr Ahmed
          </h1>
        </div>
        <div style="padding:24px;line-height:1.6;">
          <p style="margin:0 0 12px;">Assalamu Alaikum ${safeName},</p>
          <p style="margin:0 0 18px;color:#374151;">
            Use the following 6-digit verification code to complete your sign-in to the Admin Panel:
          </p>
          <div style="margin:0 0 18px;padding:16px;border-radius:10px;background:#faf9f4;border:1px solid #d1d5db;text-align:center;">
            <span style="font-size:30px;font-weight:800;letter-spacing:0.28em;color:#064e3b;font-family:monospace;">
              ${safeOtp}
            </span>
          </div>
          <p style="margin:0 0 14px;font-size:14px;color:#374151;">
            This verification code expires in <strong>${mins} minutes</strong> and is valid for a single login attempt.
          </p>
          <div style="padding:12px 14px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:13px;">
            <strong>Security Warning:</strong> If you did not initiate this Admin sign-in, ignore this message, never share the code, and change your administrator password immediately.
          </div>
        </div>
      </div>
    </div>
  `;

  return { subject, text, html };
}

export async function sendAdminOtpEmail(input: {
  to: string;
  name?: string | null;
  otp: string;
  expiresMinutes?: number;
}): Promise<{
  delivered: boolean;
  recipient?: string;
  reason?: "SMTP_NOT_CONFIGURED" | "SMTP_DELIVERY_FAILED";
}> {
  if (!isAdminOtpSmtpConfigured()) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "admin_otp_email_skipped",
        reason: "SMTP_NOT_CONFIGURED",
      })
    );
    return { delivered: false, reason: "SMTP_NOT_CONFIGURED" };
  }

  const host = process.env.SMTP_HOST!.trim();
  const port = Number(process.env.SMTP_PORT);
  const secure =
    process.env.SMTP_SECURE?.trim().toLowerCase() === "true" || port === 465;
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_PASSWORD!.trim();
  const from =
    process.env.SMTP_FROM?.trim() ||
    `Al-Shaikh Abu Ibrahim Israr Ahmed <${user}>`;
  const recipient = input.to.trim().toLowerCase();

  if (!isPreviewEmailRecipientAllowed(recipient)) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "preview_recipient_blocked",
        channel: "admin_otp",
      })
    );
    return { delivered: false, reason: "SMTP_DELIVERY_FAILED" };
  }

  if (
    /[\r\n]/.test(from) ||
    /[\r\n]/.test(recipient) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)
  ) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "admin_otp_email_failed",
        reason: "INVALID_ADDRESS_FORMAT",
      })
    );
    return { delivered: false, reason: "SMTP_DELIVERY_FAILED" };
  }

  const isLocalHost = host === "127.0.0.1" || host === "localhost";

  const template = buildAdminOtpEmailTemplate({
    name: input.name,
    otp: input.otp,
    expiresMinutes: input.expiresMinutes ?? 5,
  });

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !isLocalHost && !secure && port === 587,
      tls: isLocalHost ? undefined : { minVersion: "TLSv1.2" },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: recipient,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });

    return { delivered: true, recipient };
  } catch {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "admin_otp_email_failed",
        reason: "SMTP_DELIVERY_FAILED",
      })
    );
    return { delivered: false, reason: "SMTP_DELIVERY_FAILED" };
  }
}

export async function sendLiveClassNotificationEmail(input: {
  to: string;
  recipientName?: string | null;
  subject: string;
  headline: string;
  intro: string;
  classTitle: string;
  courseTitle: string;
  startsAtLabel: string;
  durationMinutes: number;
  joinUrl: string;
  joinNote?: string | null;
  ctaLabel?: string;
}): Promise<{
  delivered: boolean;
  provider?: "resend" | "smtp";
  reason?: "NOT_CONFIGURED" | "DELIVERY_FAILED" | "PREVIEW_RECIPIENT_BLOCKED";
}> {
  const recipient = input.to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || /[\r\n]/.test(recipient)) {
    return { delivered: false, reason: "DELIVERY_FAILED" };
  }

  if (!isPreviewEmailRecipientAllowed(recipient)) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "mailer",
        event: "preview_recipient_blocked",
        channel: "live_class",
      })
    );
    return { delivered: false, reason: "PREVIEW_RECIPIENT_BLOCKED" };
  }

  const safeName = escapeHtml(input.recipientName?.trim() || "Assalamu Alaikum");
  const safeHeadline = escapeHtml(input.headline);
  const safeIntro = escapeHtml(input.intro);
  const safeClassTitle = escapeHtml(input.classTitle);
  const safeCourseTitle = escapeHtml(input.courseTitle);
  const safeStartsAt = escapeHtml(input.startsAtLabel);
  const safeJoinUrl = escapeHtml(input.joinUrl);
  const safeNote = input.joinNote?.trim() ? escapeHtml(input.joinNote.trim()) : "";
  const safeCta = escapeHtml(input.ctaLabel?.trim() || "Join Live Classroom");

  const html = `
    <div style="background:#faf9f4;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#111827;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
        <div style="background:#064e3b;padding:18px 24px;color:#ffffff;">
          <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#f3d27a;font-weight:700;">
            Live Classroom Notification
          </div>
          <h1 style="margin:6px 0 0;font-size:18px;font-weight:700;">
            ${safeHeadline}
          </h1>
        </div>
        <div style="padding:24px;line-height:1.6;">
          <p style="margin:0 0 12px;">Assalamu Alaikum ${safeName},</p>
          <p style="margin:0 0 16px;color:#374151;">${safeIntro}</p>
          <div style="margin:0 0 18px;padding:14px 16px;border-radius:10px;background:#faf9f4;border:1px solid #e5e7eb;">
            <div><strong>Class:</strong> ${safeClassTitle}</div>
            <div><strong>Course:</strong> ${safeCourseTitle}</div>
            <div><strong>Time (UTC):</strong> ${safeStartsAt}</div>
            <div><strong>Duration:</strong> ${input.durationMinutes} minutes</div>
            ${safeNote ? `<div style="margin-top:8px;"><strong>Note:</strong> ${safeNote}</div>` : ""}
          </div>
          <p style="margin:0 0 18px;">
            <a href="${safeJoinUrl}" style="display:inline-block;padding:11px 20px;background:#064e3b;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;">
              ${safeCta}
            </a>
          </p>
          <p style="margin:0;font-size:13px;color:#6b7280;">
            Direct classroom link: <a href="${safeJoinUrl}">${safeJoinUrl}</a>
          </p>
        </div>
      </div>
    </div>
  `;

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    const fromEmail =
      process.env.EMAIL_FROM?.trim() || "Shaykh Abu Ibrahim <noreply@shaykhabuibrahim.com>";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject: input.subject,
          html,
        }),
      });
      if (response.ok) {
        return { delivered: true, provider: "resend" };
      }
    } catch {
      // Fall through to SMTP fallback if configured
    }
  }

  if (isAdminOtpSmtpConfigured()) {
    const host = process.env.SMTP_HOST!.trim();
    const port = Number(process.env.SMTP_PORT);
    const secure =
      process.env.SMTP_SECURE?.trim().toLowerCase() === "true" || port === 465;
    const user = process.env.SMTP_USER!.trim();
    const pass = process.env.SMTP_PASSWORD!.trim();
    const from =
      process.env.SMTP_FROM?.trim() ||
      `Al-Shaikh Abu Ibrahim Israr Ahmed <${user}>`;
    const isLocalHost = host === "127.0.0.1" || host === "localhost";

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        requireTLS: !isLocalHost && !secure && port === 587,
        tls: isLocalHost ? undefined : { minVersion: "TLSv1.2" },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
        auth: { user, pass },
      });

      await transporter.sendMail({
        from,
        to: recipient,
        subject: input.subject,
        html,
      });

      return { delivered: true, provider: "smtp" };
    } catch {
      return { delivered: false, reason: "DELIVERY_FAILED" };
    }
  }

  return {
    delivered: false,
    reason: resendApiKey ? "DELIVERY_FAILED" : "NOT_CONFIGURED",
  };
}
