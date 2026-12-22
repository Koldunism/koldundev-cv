import type { JobFitRequest, JobFitResponse } from "@/shared/contracts/job-fit";
import {
  type DomainError,
  NotAJobDescriptionError,
  UpstreamError,
} from "@/shared/errors/domain-errors";
import { assessFit, type SectionIndex } from "../domain/fit-assessment";
import type { Clock, GatewayResult, JobFitGateway, JobFitLogEntry, RateLimiter } from "./ports";

export type AnalyzeJobFitDeps = {
  gateway: JobFitGateway;
  limiter: RateLimiter;
  clock: Clock;
  sections: SectionIndex;
  log: (entry: JobFitLogEntry) => void;
};

export type JobFitContext = { ip: string | null; signal: AbortSignal };
export type JobFitOutcome =
  { ok: true; response: JobFitResponse } | { ok: false; error: DomainError };

/**
 * One Job Fit analysis (E-04), in this order: visitor limit and daily budget (before any LLM
 * call), the model's draft, then the server-side evidence check that decides what is shown
 * (US-02). Nothing is stored; only counts are logged.
 */
export class AnalyzeJobFit {
  constructor(private readonly deps: AnalyzeJobFitDeps) {}

  async execute(request: JobFitRequest, context: JobFitContext): Promise<JobFitOutcome> {
    const { gateway, limiter, clock, sections } = this.deps;
    const started = clock.now();
    const entry = (fields: Partial<JobFitLogEntry> & Pick<JobFitLogEntry, "outcome">) =>
      this.record({
        chars: request.jobDescription.length,
        latencyMs: clock.now().getTime() - started.getTime(),
        requirements: 0,
        rejectedEvidence: 0,
        model: null,
        ...fields,
      });

    const allowed = await limiter.consume({ feature: "job_fit", ip: context.ip, now: started });
    if (!allowed.ok) {
      entry({ outcome: "limited" });
      return { ok: false, error: allowed.error };
    }

    let result: GatewayResult;
    try {
      result = await gateway.assess({
        jobDescription: request.jobDescription,
        signal: context.signal,
      });
    } catch (error) {
      entry({ outcome: "upstream_error" });
      return {
        ok: false,
        error: error instanceof UpstreamError ? error : new UpstreamError("Job Fit failed"),
      };
    }

    if (result.kind === "refusal") {
      entry({ outcome: "refusal" });
      return { ok: false, error: new UpstreamError("Refused") };
    }

    const assessment = assessFit(result.draft, sections);
    if (!result.draft.isJobDescription || assessment.requirements.length === 0) {
      entry({ outcome: "not_a_job_description", model: result.model });
      return { ok: false, error: new NotAJobDescriptionError("No job requirements found") };
    }

    const latencyMs = clock.now().getTime() - started.getTime();
    entry({
      outcome: "ok",
      latencyMs,
      requirements: assessment.requirements.length,
      rejectedEvidence: assessment.rejectedEvidence,
      model: result.model,
    });
    return {
      ok: true,
      response: {
        requirements: assessment.requirements,
        summary: assessment.summary,
        truncated: assessment.truncated,
        latencyMs,
      },
    };
  }

  private record(entry: JobFitLogEntry): void {
    try {
      this.deps.log(entry);
    } catch {
      // Logging never breaks an analysis.
    }
  }
}
