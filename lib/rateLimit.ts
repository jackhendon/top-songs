import type { NextRequest } from "next/server";

/**
 * Best-effort, per-instance rate limiting for the API routes.
 *
 * Each serverless instance keeps its own counters, so this does not give a
 * global limit: a determined client spread across instances gets through. What
 * it does do is stop one fast client hammering one warm instance, which is the
 * common case for scrapers, and keep that instance's memory bounded. A global
 * limit belongs in front of the function, in a Vercel Firewall rate-limit
 * rule, where blocked requests are never invoked or billed.
 */

interface Window {
  count: number;
  resetAt: number;
}

// Above this many tracked clients, expired entries are swept. If a flood of
// distinct IPs still leaves it over the cap, it is cleared outright: briefly
// forgetting counts is better than growing without bound.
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
 * Fixed-window counter. `bucket` keeps routes (or kinds of request) from
 * sharing a budget.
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
