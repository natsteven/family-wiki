// In-memory fixed-window rate limiter. Fine for this app because it runs as a
// single `next start` process; counts reset when the server restarts.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function sweep(now: number) {
  if (buckets.size < 10_000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** True if `key` has already used up `limit` hits in the current window. */
export function isLimited(key: string, limit: number): boolean {
  const bucket = buckets.get(key);
  return !!bucket && bucket.resetAt > Date.now() && bucket.count >= limit;
}

/** Record one hit against `key`. */
export function hit(key: string, windowMs: number) {
  const now = Date.now();
  sweep(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    bucket.count += 1;
  }
}

export function clear(key: string) {
  buckets.delete(key);
}

/**
 * Best-effort client IP. Behind Cloudflare Tunnel the real address is in
 * CF-Connecting-IP; the app itself only listens on 127.0.0.1, so these
 * headers can't be set by anyone who bypasses the tunnel.
 */
export function clientIp(headers: Headers): string {
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}
