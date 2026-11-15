/**
 * In-memory sliding-window rate limiter — PROJECT_PLAN.md §9.
 * Login 5/15min/IP · complaint 3/hour/IP · track 10/hour/IP · upload 20/hour.
 * Single-node deployment; swap for a shared store only if horizontally scaled.
 */

type Bucket = { count: number; resetAt: number };

const globalForLimiter = globalThis as unknown as { __fabssRateBuckets?: Map<string, Bucket> };
const buckets: Map<string, Bucket> = (globalForLimiter.__fabssRateBuckets ??= new Map());

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  /** Seconds until the window resets (present when blocked). */
  retryAfter?: number;
};

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }

  if (bucket.count >= limit) {
    return { ok: false, remaining: 0, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count };
}

/** Named limits from §9. */
export const RATE_LIMITS = {
  login: { limit: 5, windowMs: 15 * 60 * 1000 },
  complaint: { limit: 3, windowMs: 60 * 60 * 1000 },
  track: { limit: 10, windowMs: 60 * 60 * 1000 },
  upload: { limit: 20, windowMs: 60 * 60 * 1000 },
} as const;

/** Clear a bucket (used after a successful login so legit users are never locked out). */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

// Opportunistic cleanup so idle keys do not accumulate forever.
if (!globalThis.__fabssRateJanitor) {
  globalThis.__fabssRateJanitor = setInterval(
    () => {
      const now = Date.now();
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
      }
    },
    10 * 60 * 1000,
  );
  globalThis.__fabssRateJanitor.unref?.();
}

declare global {
  var __fabssRateJanitor: ReturnType<typeof setInterval> | undefined;
}
