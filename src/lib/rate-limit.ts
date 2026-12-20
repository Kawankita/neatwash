interface Bucket {
  count: number;
  resetAt: number;
}

const globalStore = globalThis as unknown as { __neatwashRateLimit?: Map<string, Bucket> };
const buckets = (globalStore.__neatwashRateLimit ??= new Map<string, Bucket>());

/** Keep the in-memory limiter bounded so spoofed keys cannot exhaust memory. */
const MAX_BUCKETS = 5000;
const MAX_KEY_LENGTH = 220;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function pruneBuckets(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

/** Small in-memory fixed-window limiter for sensitive endpoints (per server instance). */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  pruneBuckets(now);
  const safeKey = key.slice(0, MAX_KEY_LENGTH);
  const bucket = buckets.get(safeKey);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(safeKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Clears a bucket after a legitimate action (e.g. successful login). */
export function rateLimitReset(key: string): void {
  buckets.delete(key.slice(0, MAX_KEY_LENGTH));
}

/**
 * Resolves the client address for rate limiting. When behind a trusted proxy
 * (ngrok, Vercel, Cloudflare) the right-most X-Forwarded-For entry is the one
 * appended by the proxy; taking the first entry lets callers spoof a new IP on
 * every request. Deployments without a proxy should not trust forwarding headers.
 */
export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const chain = forwarded
    ?.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const ip =
    (chain && chain.length > 0 ? chain[chain.length - 1] : undefined) ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";
  return `${scope}:${ip}`;
}

export function tooManyRequests(retryAfterSeconds: number, message: string): Response {
  return Response.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}
