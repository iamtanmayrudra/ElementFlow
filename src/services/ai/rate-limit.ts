export interface RateLimiter {
  /** Records one request for `key`; reports when the caller must wait. */
  check(key: string): { ok: true } | { ok: false; retryAfterSeconds: number };
}

export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

/**
 * Sliding-window limiter held in process memory. It protects a single server
 * instance from runaway clients; a deployment with several instances needs a
 * shared store (Redis, the database) behind the same interface.
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const { limit, windowMs } = options;
  const now = options.now ?? Date.now;
  const hits = new Map<string, number[]>();

  const MAX_KEYS = 5_000;

  return {
    check(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter(
        (time) => t - time < windowMs,
      );

      if (recent.length >= limit) {
        hits.set(key, recent);
        const oldest = recent[0];
        return {
          ok: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((oldest + windowMs - t) / 1000),
          ),
        };
      }

      recent.push(t);
      hits.set(key, recent);

      // Bound memory: drop idle keys once the table grows large.
      if (hits.size > MAX_KEYS) {
        for (const [k, times] of hits) {
          if (times.every((time) => t - time >= windowMs)) hits.delete(k);
        }
      }
      return { ok: true };
    },
  };
}
