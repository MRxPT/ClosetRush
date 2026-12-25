/**
 * ClosetRush — Rate Limiter
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  DEVELOPMENT / SINGLE-INSTANCE ONLY — NOT FOR PRODUCTION    ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * This module implements an in-process sliding-window rate limiter
 * backed by a bounded in-memory Map. It works correctly on a single
 * Node.js process (local dev server, single-instance staging).
 *
 * IT DOES NOT PROVIDE DISTRIBUTED RATE LIMITING.
 *
 * On Vercel serverless, every cold-start creates a new function instance
 * with its own empty Map. An attacker hitting multiple instances
 * simultaneously can exceed the per-instance limit across instances.
 * This limiter reduces abuse but cannot prevent it on multi-instance
 * deployments.
 *
 * ── Production upgrade (required before launch) ──────────────────
 *
 * Replace this module with Upstash Redis distributed rate limiting:
 *
 *   Step 1: Create a free Redis database at https://upstash.com
 *   Step 2: Install the client (requires approval before adding deps):
 *             npm install @upstash/ratelimit @upstash/redis
 *   Step 3: Set environment variables:
 *             UPSTASH_REDIS_REST_URL=https://...upstash.io
 *             UPSTASH_REDIS_REST_TOKEN=...
 *   Step 4: Replace the rateLimit() function below with:
 *
 *     import { Ratelimit } from "@upstash/ratelimit";
 *     import { Redis } from "@upstash/redis";
 *
 *     const redis = Redis.fromEnv();
 *     const limiters = {
 *       login:      new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(5,  "60 s") }),
 *       signup:     new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, "600 s") }),
 *       otp_send:   new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, "300 s") }),
 *       otp_verify: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10,"300 s") }),
 *       reset_pass: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, "900 s") }),
 *       chatbot:    new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, "60 s") }),
 *       analytics:  new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(60, "60 s") }),
 *     };
 *
 *     export async function rateLimit(identifier, action, _opts) {
 *       const limiter = limiters[action];
 *       if (!limiter) return { allowed: true, remaining: 999, retryAfterSecs: 0 };
 *       const result = await limiter.limit(identifier);
 *       return {
 *         allowed: result.success,
 *         remaining: result.remaining,
 *         retryAfterSecs: Math.ceil((result.reset - Date.now()) / 1000),
 *       };
 *     }
 *
 * ─────────────────────────────────────────────────────────────────
 */

/** @type {Map<string, { count: number; windowStart: number }>} */
const store = new Map();

/** Maximum entries before we force a full prune (prevents unbounded growth) */
const MAX_STORE_SIZE = 10_000;

/**
 * Prune entries whose sliding window has fully expired.
 * Called on every check and when the store exceeds MAX_STORE_SIZE.
 */
function pruneExpired(windowSecs) {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now - entry.windowStart >= windowSecs * 1000) {
      store.delete(key);
    }
  }
}

/**
 * Check and increment the rate limit for a given key.
 *
 * @param {string} identifier   — typically the client IP address
 * @param {string} action       — logical action name, e.g. "login", "otp_send"
 * @param {{ limit: number, windowSecs: number }} options
 * @returns {{ allowed: boolean, remaining: number, retryAfterSecs: number }}
 */
export function rateLimit(identifier, action, { limit, windowSecs }) {
  const key = `${action}:${identifier}`;
  const now = Date.now();

  // Prune expired entries to keep memory bounded
  if (store.size >= MAX_STORE_SIZE) {
    pruneExpired(windowSecs);
  }

  const entry = store.get(key);

  if (!entry || now - entry.windowStart >= windowSecs * 1000) {
    // New window
    store.set(key, { count: 1, windowStart: now });
    return { allowed: true, remaining: limit - 1, retryAfterSecs: 0 };
  }

  if (entry.count >= limit) {
    const retryAfterSecs = Math.ceil(
      (windowSecs * 1000 - (now - entry.windowStart)) / 1000
    );
    return { allowed: false, remaining: 0, retryAfterSecs };
  }

  entry.count += 1;
  return { allowed: true, remaining: limit - entry.count, retryAfterSecs: 0 };
}

/**
 * Extract the client IP from a Next.js request.
 * Prefers the x-forwarded-for header set by Vercel/proxies.
 */
export function getClientIp(request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Pre-configured rate limit profiles.
 * Adjust limits to match your expected legitimate traffic.
 */
export const RATE_LIMITS = {
  /** Password login: 5 attempts per 60 seconds per IP */
  login:        { limit: 5,  windowSecs: 60  },
  /** Account signup: 3 per 10 minutes per IP */
  signup:       { limit: 3,  windowSecs: 600 },
  /** OTP send: 3 per 5 minutes per IP */
  otp_send:     { limit: 3,  windowSecs: 300 },
  /** OTP verify: 10 per 5 minutes per IP (allow retries but prevent brute-force) */
  otp_verify:   { limit: 10, windowSecs: 300 },
  /** Password reset: 3 per 15 minutes per IP */
  reset_pass:   { limit: 3,  windowSecs: 900 },
  /** Chatbot: 20 per 60 seconds per IP */
  chatbot:      { limit: 20, windowSecs: 60  },
  /** Analytics tracking: 60 per 60 seconds per IP */
  analytics:    { limit: 60, windowSecs: 60  },
};
