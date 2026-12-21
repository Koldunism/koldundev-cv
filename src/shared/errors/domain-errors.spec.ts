import { describe, expect, it } from "vitest";
import {
  BudgetExhaustedError,
  DOMAIN_ERROR_CODES,
  DomainError,
  ForbiddenOriginError,
  NotAJobDescriptionError,
  RateLimitedError,
  toHttpStatus,
  UpstreamError,
  ValidationError,
} from "./domain-errors";

describe("toHttpStatus", () => {
  it("maps the 6 domain codes to their HTTP status", () => {
    expect(toHttpStatus("VALIDATION_ERROR")).toBe(400);
    expect(toHttpStatus("NOT_A_JOB_DESCRIPTION")).toBe(422);
    expect(toHttpStatus("RATE_LIMITED")).toBe(429);
    expect(toHttpStatus("BUDGET_EXHAUSTED")).toBe(503);
    expect(toHttpStatus("UPSTREAM_ERROR")).toBe(502);
    expect(toHttpStatus("FORBIDDEN_ORIGIN")).toBe(403);
    expect(DOMAIN_ERROR_CODES).toHaveLength(6);
  });
});

describe("domain errors", () => {
  it("carry their code and stay instances of DomainError", () => {
    const errors = [
      new ValidationError(),
      new NotAJobDescriptionError(),
      new RateLimitedError(65),
      new BudgetExhaustedError(),
      new UpstreamError(),
      new ForbiddenOriginError(),
    ];
    expect(errors.map((error) => error.code)).toEqual(DOMAIN_ERROR_CODES);
    for (const error of errors) expect(error).toBeInstanceOf(DomainError);
  });

  it("keeps the seconds a rate-limited visitor must wait, never less than 1", () => {
    expect(new RateLimitedError(65).retryAfterSec).toBe(65);
    expect(new RateLimitedError(0).retryAfterSec).toBe(1);
  });
});
