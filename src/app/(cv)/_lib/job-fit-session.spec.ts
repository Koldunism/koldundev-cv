import { describe, expect, it } from "vitest";
import type { JobFitResponse } from "@/shared/contracts/job-fit";
import {
  headlineOf,
  INITIAL_JOB_FIT,
  isSlow,
  jobFitReducer,
  SLOW_AFTER_MS,
} from "./job-fit-session";

const RESPONSE: JobFitResponse = {
  requirements: [
    {
      requirement: "Public APIs",
      status: "match",
      evidence: [
        { sectionId: "exp-santander", label: "§1.2 Santander", quote: "first public APIs" },
      ],
    },
    {
      requirement: "AWS",
      status: "partial",
      evidence: [{ sectionId: "exp-ubix", label: "§1.1 UBIX", quote: "to AWS" }],
      note: "In progress.",
    },
    { requirement: "Kubernetes", status: "gap", evidence: [] },
  ],
  summary: { total: 3, matched: 1, partial: 1, gap: 1 },
  truncated: false,
  latencyMs: 4200,
};

describe("jobFitReducer", () => {
  it("goes from idle to loading to result", () => {
    const loading = jobFitReducer(INITIAL_JOB_FIT, { type: "start", now: 1_000 });
    expect(loading).toEqual({ kind: "loading", startedAt: 1_000 });
    expect(jobFitReducer(loading, { type: "succeed", response: RESPONSE })).toEqual({
      kind: "result",
      response: RESPONSE,
    });
  });

  it("shows the client-side length message without sending (US-01 #2)", () => {
    expect(jobFitReducer(INITIAL_JOB_FIT, { type: "invalid", message: "too short" })).toEqual({
      kind: "invalid",
      message: "too short",
    });
  });

  it("maps each server error to its state (US-01 #3, #4, §4)", () => {
    const loading = jobFitReducer(INITIAL_JOB_FIT, { type: "start", now: 0 });
    const fail = (code: Parameters<typeof jobFitReducer>[1] & { type: "fail" }) =>
      jobFitReducer(loading, code);
    expect(fail({ type: "fail", code: "NOT_A_JOB_DESCRIPTION", now: 0 })).toEqual({
      kind: "not-a-job-description",
    });
    expect(fail({ type: "fail", code: "UPSTREAM_ERROR", now: 0 })).toEqual({ kind: "failed" });
    expect(fail({ type: "fail", code: "RATE_LIMITED", retryAfterSec: 65, now: 10_000 })).toEqual({
      kind: "rate-limited",
      until: 75_000,
    });
    expect(fail({ type: "fail", code: "BUDGET_EXHAUSTED", now: 0 })).toEqual({ kind: "budget" });
    expect(fail({ type: "fail", code: "VALIDATION_ERROR", now: 0 })).toEqual({
      kind: "invalid",
      message: "Please paste plain text: hidden formatting characters are not allowed.",
    });
  });

  it("cancel and edit go back to the form; the limit expires back to idle", () => {
    const loading = jobFitReducer(INITIAL_JOB_FIT, { type: "start", now: 0 });
    expect(jobFitReducer(loading, { type: "cancel" })).toEqual(INITIAL_JOB_FIT);
    const result = jobFitReducer(loading, { type: "succeed", response: RESPONSE });
    expect(jobFitReducer(result, { type: "edit" })).toEqual(INITIAL_JOB_FIT);
    const limited = jobFitReducer(loading, {
      type: "fail",
      code: "RATE_LIMITED",
      retryAfterSec: 1,
      now: 0,
    });
    expect(jobFitReducer(limited, { type: "expire" })).toEqual(INITIAL_JOB_FIT);
  });

  it("ignores a late answer after cancel, and edits that would drop a limit", () => {
    expect(jobFitReducer(INITIAL_JOB_FIT, { type: "succeed", response: RESPONSE })).toEqual(
      INITIAL_JOB_FIT,
    );
    const limited = { kind: "rate-limited", until: 5_000 } as const;
    expect(jobFitReducer(limited, { type: "edit" })).toBe(limited);
    expect(jobFitReducer({ kind: "budget" }, { type: "start", now: 0 })).toEqual({
      kind: "budget",
    });
  });
});

describe("isSlow", () => {
  it("turns on after 20 s of loading (user-flows §F3)", () => {
    const loading = { kind: "loading", startedAt: 0 } as const;
    expect(isSlow(loading, SLOW_AFTER_MS - 1)).toBe(false);
    expect(isSlow(loading, SLOW_AFTER_MS)).toBe(true);
    expect(isSlow(INITIAL_JOB_FIT, SLOW_AFTER_MS)).toBe(false);
  });
});

describe("headlineOf", () => {
  it("counts matches and partials as evidence, and pluralizes the gaps", () => {
    expect(headlineOf(RESPONSE.summary)).toEqual({
      withEvidence: 2,
      total: 3,
      gaps: "1 honest gap",
    });
    expect(headlineOf({ total: 12, matched: 7, partial: 2, gap: 3 }).gaps).toBe("3 honest gaps");
  });
});
