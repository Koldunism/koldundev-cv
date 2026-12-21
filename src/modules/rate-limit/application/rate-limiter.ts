import type { BudgetExhaustedError, RateLimitedError } from "@/shared/errors/domain-errors";
import type { Feature } from "../domain/policy";

export type { Feature };

export type ConsumeResult =
  { ok: true } | { ok: false; error: RateLimitedError | BudgetExhaustedError };

/**
 * Port shared by every feature that spends the LLM budget (Ask now, Job Fit in E04): the
 * features depend on rate-limit, never the other way round.
 */
export interface RateLimiter {
  /** Counts one request for the visitor and, when allowed, one LLM call of the daily budget. */
  consume(input: { feature: Feature; ip: string | null; now: Date }): Promise<ConsumeResult>;
}
