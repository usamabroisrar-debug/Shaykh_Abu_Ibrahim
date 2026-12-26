import { createHash } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const RATE_LIMIT_MAX_KEYS = 5000;
const REDIS_TIMEOUT_MS = 1500;
const rateLimitStore = new Map<string, RateLimitBucket>();
const upstashLimiters = new Map<string, Ratelimit>();
let cachedRedis: Redis | null | undefined;

function getUpstashRedis(): Redis | null {
  if (cachedRedis !== undefined) {
    return cachedRedis;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    cachedRedis = null;
    return null;
  }

  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

function getUpstashLimiter(limit: number, windowMs: number): Ratelimit | null {
  const redis = getUpstashRedis();
  if (!redis) {
    return null;
  }

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const cacheKey = `${limit}:${windowSeconds}`;
  let limiter = upstashLimiters.get(cacheKey);

  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
      prefix: "shaykh-rl",
      analytics: false,
    });
    upstashLimiters.set(cacheKey, limiter);
  }

  return limiter;
}

function pruneRateLimitStore(now: number) {
  if (rateLimitStore.size < RATE_LIMIT_MAX_KEYS) {
    return;
  }

  for (const [key, bucket] of rateLimitStore.entries()) {
    if (bucket.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }

  if (rateLimitStore.size >= RATE_LIMIT_MAX_KEYS) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey) {
      rateLimitStore.delete(oldestKey);
    }
  }
}

function checkInMemoryRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  pruneRateLimitStore(now);

  const existing = rateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
      provider: "memory" as const,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      provider: "memory" as const,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    provider: "memory" as const,
  };
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  options?: {
    failClosedInProduction?: boolean;
    requireDistributed?: boolean;
  }
): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  provider: "upstash" | "memory" | "unavailable";
}> {
  const mustFailClosed =
    Boolean(options?.requireDistributed) ||
    (Boolean(options?.failClosedInProduction) && process.env.NODE_ENV === "production");
  const limiter = getUpstashLimiter(limit, windowMs);

  if (limiter) {
    try {
      const result = await Promise.race([
        limiter.limit(key),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("UPSTASH_TIMEOUT")), REDIS_TIMEOUT_MS)
        ),
      ]);

      return {
        allowed: result.success,
        remaining: result.remaining,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((result.reset - Date.now()) / 1000)
        ),
        provider: "upstash",
      };
    } catch {
      if (mustFailClosed) {
        logSecurityEvent({
          action: "rate_limit.unavailable",
          outcome: "DENIED",
          detail: "redis_unavailable_fail_closed",
        });
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: 60,
          provider: "unavailable",
        };
      }
      console.warn(
        JSON.stringify({
          ts: new Date().toISOString(),
          scope: "security",
          action: "rate_limit.fallback",
          outcome: "ERROR",
          detail: "redis_unavailable_using_memory_fallback",
        })
      );
    }
  } else if (mustFailClosed) {
    logSecurityEvent({
      action: "rate_limit.unavailable",
      outcome: "DENIED",
      detail: "redis_not_configured_fail_closed",
    });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
      provider: "unavailable",
    };
  }

  return checkInMemoryRateLimit(key, limit, windowMs);
}

export async function checkAdminOtpRateLimit(input: {
  scope: "init" | "verify" | "resend" | "exchange";
  ipHash: string;
  accountKey: string;
  limit: number;
  windowMs: number;
}) {
  const [accountCheck, ipCheck] = await Promise.all([
    checkRateLimit(`admin-otp:${input.scope}:acct:${input.accountKey}`, input.limit, input.windowMs, {
      failClosedInProduction: true,
    }),
    checkRateLimit(`admin-otp:${input.scope}:ip:${input.ipHash}`, input.limit, input.windowMs, {
      failClosedInProduction: true,
    }),
  ]);

  const allowed = accountCheck.allowed && ipCheck.allowed;
  return {
    allowed,
    remaining: Math.min(accountCheck.remaining, ipCheck.remaining),
    retryAfterSeconds: Math.max(accountCheck.retryAfterSeconds, ipCheck.retryAfterSeconds),
    provider:
      accountCheck.provider === "unavailable" || ipCheck.provider === "unavailable"
        ? ("unavailable" as const)
        : accountCheck.provider,
  };
}

export function resetRateLimitStoreForTests() {
  rateLimitStore.clear();
  upstashLimiters.clear();
  cachedRedis = undefined;
}

function readHeaderValue(
  headers: Headers | IncomingHttpHeaders | Record<string, unknown> | undefined,
  name: string
): string | null {
  if (!headers) {
    return null;
  }

  const raw =
    headers instanceof Headers
      ? headers.get(name)
      : (headers as Record<string, unknown>)[name];

  if (typeof raw === "string" && raw.trim()) {
    return raw.trim();
  }

  if (Array.isArray(raw) && typeof raw[0] === "string" && raw[0].trim()) {
    return raw[0].trim();
  }

  return null;
}

export function getClientIp(
  headers: Headers | IncomingHttpHeaders | Record<string, unknown> | undefined,
  remoteAddress?: string | null
): string {
  // Prefer platform-verified edge headers over spoofable x-forwarded-for.
  const vercelIp = readHeaderValue(headers, "x-vercel-forwarded-for");
  if (vercelIp) {
    return vercelIp.split(",")[0].trim();
  }

  const realIp = readHeaderValue(headers, "x-real-ip");
  if (realIp) {
    return realIp;
  }

  const cfIp = readHeaderValue(headers, "cf-connecting-ip");
  if (cfIp) {
    return cfIp;
  }

  if (remoteAddress && remoteAddress !== "::1" && remoteAddress !== "127.0.0.1") {
    return remoteAddress;
  }

  const forwarded = readHeaderValue(headers, "x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return remoteAddress || "unknown";
}

export function hashClientIdentifier(identifier: string): string {
  const salt = process.env.NEXTAUTH_SECRET || "local-rate-limit-salt";
  return createHash("sha256").update(`${salt}:${identifier}`).digest("hex").slice(0, 16);
}

export function isSafeUrl(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeRedirectPath(
  value: string | null | undefined,
  fallback = "/"
): string {
  if (!value) {
    return fallback;
  }

  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }

  return trimmed;
}

export function logSecurityEvent(event: {
  action: string;
  outcome: "SUCCESS" | "DENIED" | "ERROR";
  actorId?: string | null;
  actorRole?: string | null;
  targetType?: string;
  targetId?: string;
  detail?: string;
}) {
  const entry = {
    ts: new Date().toISOString(),
    scope: "security",
    ...event,
  };

  if (event.outcome === "DENIED" || event.outcome === "ERROR") {
    console.warn(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}
