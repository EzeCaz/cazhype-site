// Simple in-memory rate limiter for the leads API.
// Limits: 10 submissions per IP per hour.

const WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_REQUESTS = 10;

// Map<ip, number[]>  — array of request timestamps within the window.
const store = new Map<string, number[]>();

function pruneOld(timestamps: number[], now: number): number[] {
  return timestamps.filter((t) => now - t < WINDOW_MS);
}

/** Returns true if the IP is within the rate limit, false if exceeded. */
export function rateLimitOk(ip: string): boolean {
  const now = Date.now();
  const arr = pruneOld(store.get(ip) ?? [], now);
  if (arr.length >= MAX_REQUESTS) {
    store.set(ip, arr);
    return false;
  }
  arr.push(now);
  store.set(ip, arr);
  return true;
}

/** Returns remaining requests for the IP in the current window. */
export function rateLimitRemaining(ip: string): number {
  const now = Date.now();
  const arr = pruneOld(store.get(ip) ?? [], now);
  store.set(ip, arr);
  return Math.max(0, MAX_REQUESTS - arr.length);
}

/** Extract a best-effort client IP from request headers. */
export function getClientIp(req: Request): string {
  const headers = req.headers;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const real = headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}
