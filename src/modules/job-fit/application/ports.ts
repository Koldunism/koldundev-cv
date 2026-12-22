import type { AssessmentDraft } from "../domain/fit-assessment";

export type GatewayResult =
  | { kind: "assessment"; draft: AssessmentDraft; model: string | null }
  /** The provider's safety classifiers declined, fallbacks included. */
  | { kind: "refusal" };

export interface JobFitGateway {
  /** Throws `UpstreamError` when the provider fails or returns unusable output. */
  assess(input: { jobDescription: string; signal: AbortSignal }): Promise<GatewayResult>;
}

export type {
  ConsumeResult,
  RateLimiter,
} from "@/modules/rate-limit/application/rate-limiter";

/** What the server may log about one analysis: never the job description (US-01 §5). */
export type JobFitLogEntry = {
  chars: number;
  latencyMs: number;
  outcome: "ok" | "not_a_job_description" | "upstream_error" | "refusal" | "limited";
  requirements: number;
  rejectedEvidence: number;
  model: string | null;
};

export interface Clock {
  now(): Date;
}
