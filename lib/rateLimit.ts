import type { NextRequest } from "next/server";

/**
 * Simple rate limiting for the API routes.
 *
 * Each serverless instance keeps its own counts, so this is not a global
 * limit. It stops one fast client from overloading one instance, which is what
 * most scrapers do. A global limit needs a Vercel Firewall rule, which also
 * blocks requests before they are billed.
 */

interface Window {
  count: number;
  resetAt: number;
}

// Above this many clients, expired entries are removed. If it is still over,
// everything is cleared, so memory use stays bounded.
const MAX_TRACKED = 5_000;

const buckets = new Map<string, Map<string, Window>>();

function sweep(windows: Map<string, Window>, now: number) {
  for (const [key, w] of windows) {
    if (now > w.resetAt) windows.delete(key);
  }
  if (windows.size > MAX_TRACKED) windows.clear();
}

/** The caller's IP as Vercel reports it. Vercel overwrites both headers. */
export function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

export interface RateLimitResult {
  limited: boolean;
  /** Seconds until the caller's window resets. */
  retryAfter: number;
}

/**
 * A fixed-window counter. Each `bucket` has its own limit, so routes do not
 * share one.
 */
export function rateLimit(
  bucket: string,
  key: string,
  max: number,
  windowMs = 60_000,
): RateLimitResult {
  const now = Date.now();
  let windows = buckets.get(bucket);
  if (!windows) {
    windows = new Map();
    buckets.set(bucket, windows);
  }

  const entry = windows.get(key);
  if (!entry || now > entry.resetAt) {
    if (windows.size >= MAX_TRACKED) sweep(windows, now);
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false, retryAfter: 0 };
  }

  entry.count++;
  return {
    limited: entry.count > max,
    retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}
