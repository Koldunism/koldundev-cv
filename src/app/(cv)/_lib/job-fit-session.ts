import type { FitSummary, JobFitResponse } from "@/shared/contracts/job-fit";
import type { DomainErrorCode } from "@/shared/errors/domain-errors";

/** "Taking longer than usual…" and [Cancel] appear after this (user-flows §F3). */
export const SLOW_AFTER_MS = 20_000;

/** The 400 the client cannot catch first: lengths are checked before sending. */
const PLAIN_TEXT_MESSAGE = "Please paste plain text: hidden formatting characters are not allowed.";

/** What the Job Fit drawer shows. The pasted text lives beside it and survives every state. */
export type JobFitStatus =
  | { kind: "idle" }
  | { kind: "invalid"; message: string }
  | { kind: "loading"; startedAt: number }
  | { kind: "result"; response: JobFitResponse }
  | { kind: "not-a-job-description" }
  | { kind: "failed" }
  | { kind: "rate-limited"; until: number }
  | { kind: "budget" };

export type JobFitAction =
  | { type: "invalid"; message: string }
  | { type: "start"; now: number }
  | { type: "succeed"; response: JobFitResponse }
  | { type: "fail"; code: DomainErrorCode; retryAfterSec?: number; now: number }
  | { type: "cancel" }
  | { type: "edit" }
  | { type: "expire" };

export const INITIAL_JOB_FIT: JobFitStatus = { kind: "idle" };

const blocked = (status: JobFitStatus) =>
  status.kind === "rate-limited" || status.kind === "budget";

export function jobFitReducer(status: JobFitStatus, action: JobFitAction): JobFitStatus {
  switch (action.type) {
    case "invalid":
      return blocked(status) ? status : { kind: "invalid", message: action.message };
    case "start":
      return blocked(status) ? status : { kind: "loading", startedAt: action.now };
    case "succeed":
      // A late answer after Cancel is dropped.
      return status.kind === "loading" ? { kind: "result", response: action.response } : status;
    case "fail": {
      if (status.kind !== "loading") return status;
      switch (action.code) {
        case "NOT_A_JOB_DESCRIPTION":
          return { kind: "not-a-job-description" };
        case "RATE_LIMITED":
          return { kind: "rate-limited", until: action.now + (action.retryAfterSec ?? 60) * 1000 };
        case "BUDGET_EXHAUSTED":
          return { kind: "budget" };
        case "VALIDATION_ERROR":
          return { kind: "invalid", message: PLAIN_TEXT_MESSAGE };
        default:
          return { kind: "failed" };
      }
    }
    case "cancel":
      return status.kind === "loading" ? INITIAL_JOB_FIT : status;
    case "edit":
      return blocked(status) ? status : INITIAL_JOB_FIT;
    case "expire":
      return status.kind === "rate-limited" ? INITIAL_JOB_FIT : status;
  }
}

export function isSlow(status: JobFitStatus, now: number): boolean {
  return status.kind === "loading" && now - status.startedAt >= SLOW_AFTER_MS;
}

/** "**9 of 12** requirements with evidence · **3 honest gaps**": partials have evidence too. */
export function headlineOf(summary: FitSummary): {
  withEvidence: number;
  total: number;
  gaps: string;
} {
  return {
    withEvidence: summary.matched + summary.partial,
    total: summary.total,
    gaps: `${summary.gap} honest ${summary.gap === 1 ? "gap" : "gaps"}`,
  };
}
