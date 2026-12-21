/**
 * Typed domain errors (system-design §3). Domain and application code throw or return these;
 * only the HTTP layer turns them into a status with `toHttpStatus`.
 */
export const DOMAIN_ERROR_CODES = [
  "VALIDATION_ERROR",
  "NOT_A_JOB_DESCRIPTION",
  "RATE_LIMITED",
  "BUDGET_EXHAUSTED",
  "UPSTREAM_ERROR",
  "FORBIDDEN_ORIGIN",
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];

const HTTP_STATUS: Record<DomainErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_A_JOB_DESCRIPTION: 422,
  RATE_LIMITED: 429,
  BUDGET_EXHAUSTED: 503,
  UPSTREAM_ERROR: 502,
  FORBIDDEN_ORIGIN: 403,
};

export function toHttpStatus(code: DomainErrorCode): number {
  return HTTP_STATUS[code];
}

export abstract class DomainError extends Error {
  abstract readonly code: DomainErrorCode;
}

export class ValidationError extends DomainError {
  readonly code = "VALIDATION_ERROR";
}

export class NotAJobDescriptionError extends DomainError {
  readonly code = "NOT_A_JOB_DESCRIPTION";
}

export class RateLimitedError extends DomainError {
  readonly code = "RATE_LIMITED";
  readonly retryAfterSec: number;

  constructor(retryAfterSec: number) {
    super("Rate limited");
    // A countdown of 0 would tell the client to retry into the same closed window.
    this.retryAfterSec = Math.max(1, Math.ceil(retryAfterSec));
  }
}

export class BudgetExhaustedError extends DomainError {
  readonly code = "BUDGET_EXHAUSTED";
}

export class UpstreamError extends DomainError {
  readonly code = "UPSTREAM_ERROR";
}

export class ForbiddenOriginError extends DomainError {
  readonly code = "FORBIDDEN_ORIGIN";
}
