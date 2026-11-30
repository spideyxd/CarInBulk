/**
 * Rate limiting.
 *
 * The default implementation is an in-memory fixed-window counter: correct for a
 * single instance and for local development. When running MULTIPLE instances
 * (horizontal scaling), swap `store` for a shared backend such as Redis/Upstash
 * implementing the same `RateLimitStore` interface — no call sites change.
 */
import { Errors } from "@/server/errors";
import { getLogger } from "@/server/observability/logger";

const log = getLogger("rate-limit");

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

/** Fixed-window in-memory store with lazy cleanup to bound memory usage. */
export class MemoryRateLimitStore implements RateLimitStore {
  private buckets = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = Date.now();

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    this.sweep(now);
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
    }
    bucket.count += 1;
    return {
      allowed: bucket.count <= limit,
      remaining: Math.max(0, limit - bucket.count),
      resetAt: bucket.resetAt,
    };
  }

  /** Removes expired buckets at most once per minute. */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [key, bucket] of this.buckets) if (bucket.resetAt <= now) this.buckets.delete(key);
  }
}

const globalForRl = globalThis as unknown as { __cibRateLimitStore?: RateLimitStore };
const store: RateLimitStore = (globalForRl.__cibRateLimitStore ??= new MemoryRateLimitStore());

/**
 * Consumes one unit for `key`; throws RATE_LIMITED when the limit is exceeded.
 * @param key     e.g. `otp:ip:1.2.3.4`
 * @param limit   max requests per window
 * @param windowMs window length in ms
 */
export async function enforceRateLimit(key: string, limit: number, windowMs: number): Promise<void> {
  const result = await store.consume(key, limit, windowMs);
  if (!result.allowed) {
    log.warn({ key, limit, windowMs }, "rate limit exceeded");
    throw Errors.rateLimited();
  }
}
