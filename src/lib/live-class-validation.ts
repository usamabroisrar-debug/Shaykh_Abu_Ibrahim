export const LIVE_CLASS_STATUSES = [
  "SCHEDULED",
  "LIVE",
  "COMPLETED",
  "CANCELLED",
] as const;

export type LiveClassStatusValue = (typeof LIVE_CLASS_STATUSES)[number];

export function normalizeLiveClassStatus(
  raw: unknown,
  fallback?: LiveClassStatusValue
): LiveClassStatusValue | null {
  const value = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (!value) {
    return fallback ?? null;
  }
  return (LIVE_CLASS_STATUSES as readonly string[]).includes(value)
    ? (value as LiveClassStatusValue)
    : null;
}

export function normalizeLiveClassDuration(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") {
    return 60;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  const rounded = Math.round(parsed);
  if (rounded < 15 || rounded > 360) {
    return null;
  }
  return rounded;
}

export function parseTimezoneOffsetMinutes(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  const rounded = Math.round(parsed);
  if (rounded < -840 || rounded > 840) {
    return null;
  }
  return rounded;
}

/**
 * Parses either an ISO-8601 timestamp with explicit timezone or an HTML
 * `datetime-local` string (`YYYY-MM-DDTHH:mm`) adjusted by the caller's
 * `Date.getTimezoneOffset()` minutes so local times do not shift on UTC servers.
 */
export function parseLiveClassDateInput(
  rawStartsAt: string,
  timezoneOffsetMinutes?: number | null
): Date | null {
  const trimmed = rawStartsAt.trim();
  if (!trimmed) {
    return null;
  }

  const hasExplicitTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  if (!hasExplicitTimezone) {
    const localMatch = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
    );
    if (localMatch) {
      const year = Number(localMatch[1]);
      const month = Number(localMatch[2]);
      const day = Number(localMatch[3]);
      const hour = Number(localMatch[4]);
      const minute = Number(localMatch[5]);
      const second = Number(localMatch[6] || "0");

      const utcMillis = Date.UTC(year, month - 1, day, hour, minute, second);
      const check = new Date(utcMillis);
      if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day ||
        check.getUTCHours() !== hour ||
        check.getUTCMinutes() !== minute
      ) {
        return null;
      }

      if (
        typeof timezoneOffsetMinutes === "number" &&
        Number.isFinite(timezoneOffsetMinutes)
      ) {
        return new Date(utcMillis + timezoneOffsetMinutes * 60_000);
      }

      return check;
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function validateLiveKitServerConfig(): {
  configured: boolean;
  missing: string[];
  url: string;
} {
  const missing: string[] = [];
  const apiKey = process.env.LIVEKIT_API_KEY?.trim() || "";
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() || "";
  const rawUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL?.trim() || "";

  if (!apiKey) missing.push("LIVEKIT_API_KEY");
  if (!apiSecret) missing.push("LIVEKIT_API_SECRET");

  let validUrl = "";
  if (!rawUrl) {
    missing.push("NEXT_PUBLIC_LIVEKIT_URL");
  } else {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "wss:" || parsed.protocol === "https:") {
        validUrl = rawUrl;
      } else {
        missing.push("NEXT_PUBLIC_LIVEKIT_URL (must use wss:// or https://)");
      }
    } catch {
      missing.push("NEXT_PUBLIC_LIVEKIT_URL (invalid URL)");
    }
  }

  return {
    configured: missing.length === 0,
    missing,
    url: validUrl,
  };
}
