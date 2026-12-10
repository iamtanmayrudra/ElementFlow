import { createRateLimiter, type RateLimiter } from "@/services/ai/rate-limit";

/*
 * Brute-force protection. Per address and per account, so spreading guesses
 * across addresses still hits the account limit. In memory: a single server
 * instance only, like the AI limiter.
 */
const FIFTEEN_MINUTES = 15 * 60_000;

export const limits: Record<"loginAddress" | "loginAccount" | "register", RateLimiter> = {
  loginAddress: createRateLimiter({ limit: 30, windowMs: FIFTEEN_MINUTES }),
  loginAccount: createRateLimiter({ limit: 10, windowMs: FIFTEEN_MINUTES }),
  register: createRateLimiter({ limit: 10, windowMs: 60 * 60_000 }),
};
