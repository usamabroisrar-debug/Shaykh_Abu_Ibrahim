import { getSiteUrl } from "@/lib/site-url";

export async function sendPasswordResetEmail(input: {
  to: string;
  name?: string | null;
  rawToken: string;
}): Promise<{ delivered: boolean }> {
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
    return { delivered: false };
  }

  const greetingName = input.name?.trim() || "Learner";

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
    return { delivered: false };
  }

  return { delivered: true };
}
