import "server-only";
import { BudgetExhaustedError, RateLimitedError } from "@/shared/errors/domain-errors";
import type { ConsumeResult, RateLimiter } from "../application/rate-limiter";

/** Visitor IPs (TEST-NET-2) that make the scripted limiter answer 429 or 503. */
export const E2E_IPS = { rateLimited: "192.0.2.29", budget: "192.0.2.53" } as const;

/**
 * Limiter wired only when the E2E runner sets `E2E=1` (never in production), for Ask and Job Fit:
 * the visitor IP picks the answer, so no database is needed.
 */
export class ScriptedRateLimiter implements RateLimiter {
  async consume({ ip }: { ip: string | null }): Promise<ConsumeResult> {
    if (ip === E2E_IPS.rateLimited) return { ok: false, error: new RateLimitedError(65) };
    if (ip === E2E_IPS.budget) return { ok: false, error: new BudgetExhaustedError() };
    return { ok: true };
  }
}
