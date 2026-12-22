import { describe, expect, it } from "vitest";
import {
  BudgetExhaustedError,
  RateLimitedError,
  UpstreamError,
} from "@/shared/errors/domain-errors";
import { type AssessmentDraft, sectionIndexOf } from "../domain/fit-assessment";
import { AnalyzeJobFit } from "./analyze-job-fit";
import type { ConsumeResult, GatewayResult, JobFitGateway, JobFitLogEntry } from "./ports";

const JD = `Senior Backend Engineer. ${"Node.js and PostgreSQL. ".repeat(10)}`;
const sections = sectionIndexOf([
  { sectionId: "exp-santander", label: "§1.2 Santander", text: "Developed the first public APIs." },
]);

const DRAFT: AssessmentDraft = {
  isJobDescription: true,
  requirements: [
    {
      requirement: "Public APIs",
      status: "match",
      evidence: [{ sectionId: "exp-santander", quote: "first public APIs" }],
      note: "",
    },
    { requirement: "Kubernetes", status: "gap", evidence: [], note: "" },
  ],
  moreRequirementsThanListed: false,
};

function setup(options: {
  result?: GatewayResult | Error;
  limit?: ConsumeResult;
  times?: number[];
}) {
  const calls: { jobDescription: string }[] = [];
  const logs: JobFitLogEntry[] = [];
  const consumed: string[] = [];
  const gateway: JobFitGateway = {
    async assess(input) {
      calls.push({ jobDescription: input.jobDescription });
      const result = options.result ?? {
        kind: "assessment",
        draft: DRAFT,
        model: "claude-opus-5-5",
      };
      if (result instanceof Error) throw result;
      return result;
    },
  };
  const times = [...(options.times ?? [1_000, 3_500])];
  const useCase = new AnalyzeJobFit({
    gateway,
    limiter: {
      async consume({ feature }) {
        consumed.push(feature);
        return options.limit ?? { ok: true };
      },
    },
    clock: { now: () => new Date(times.length > 1 ? (times.shift() ?? 0) : (times[0] ?? 0)) },
    sections,
    log: (entry) => logs.push(entry),
  });
  const context = { ip: "203.0.113.7", signal: new AbortController().signal };
  return { useCase, calls, logs, consumed, context };
}

describe("AnalyzeJobFit", () => {
  it("returns the validated assessment with its latency (US-01 #1)", async () => {
    const { useCase, context, consumed } = setup({});
    const outcome = await useCase.execute({ jobDescription: JD }, context);
    expect(consumed).toEqual(["job_fit"]);
    expect(outcome).toEqual({
      ok: true,
      response: {
        requirements: [
          {
            requirement: "Public APIs",
            status: "match",
            evidence: [
              { sectionId: "exp-santander", label: "§1.2 Santander", quote: "first public APIs" },
            ],
          },
          { requirement: "Kubernetes", status: "gap", evidence: [] },
        ],
        summary: { total: 2, matched: 1, partial: 0, gap: 1 },
        truncated: false,
        latencyMs: 2_500,
      },
    });
  });

  it("stops before the LLM when the visitor is rate limited or the budget is spent", async () => {
    for (const error of [new RateLimitedError(65), new BudgetExhaustedError()]) {
      const { useCase, context, calls, logs } = setup({ limit: { ok: false, error } });
      const outcome = await useCase.execute({ jobDescription: JD }, context);
      expect(outcome).toEqual({ ok: false, error });
      expect(calls).toHaveLength(0);
      expect(logs[0]?.outcome).toBe("limited");
    }
  });

  it("answers NOT_A_JOB_DESCRIPTION when the model says so (US-01 #3)", async () => {
    const { useCase, context } = setup({
      result: {
        kind: "assessment",
        draft: { isJobDescription: false, requirements: [], moreRequirementsThanListed: false },
        model: null,
      },
    });
    const outcome = await useCase.execute({ jobDescription: JD }, context);
    expect(outcome.ok === false && outcome.error.code).toBe("NOT_A_JOB_DESCRIPTION");
  });

  it("answers NOT_A_JOB_DESCRIPTION when no requirement is left", async () => {
    const { useCase, context } = setup({
      result: {
        kind: "assessment",
        draft: {
          ...DRAFT,
          requirements: [{ requirement: " ", status: "gap", evidence: [], note: "" }],
        },
        model: null,
      },
    });
    const outcome = await useCase.execute({ jobDescription: JD }, context);
    expect(outcome.ok === false && outcome.error.code).toBe("NOT_A_JOB_DESCRIPTION");
  });

  it("answers UPSTREAM_ERROR when the provider fails or refuses (US-01 #4)", async () => {
    for (const result of [
      new UpstreamError("down"),
      new Error("boom"),
      { kind: "refusal" } as const,
    ]) {
      const { useCase, context } = setup({ result });
      const outcome = await useCase.execute({ jobDescription: JD }, context);
      expect(outcome.ok === false && outcome.error.code).toBe("UPSTREAM_ERROR");
    }
  });

  it("logs length, latency and counts, never the job description (US-01 §5)", async () => {
    const { useCase, context, logs } = setup({});
    await useCase.execute({ jobDescription: JD }, context);
    expect(logs).toEqual([
      {
        chars: JD.length,
        latencyMs: 2_500,
        outcome: "ok",
        requirements: 2,
        rejectedEvidence: 0,
        model: "claude-opus-5-5",
      },
    ]);
    expect(JSON.stringify(logs)).not.toContain("Node.js");
  });
});
