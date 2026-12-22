import type { GatewayResult, JobFitGateway } from "@/modules/job-fit/application/ports";
import {
  assessFit,
  isLiteralQuote,
  type SectionIndex,
} from "@/modules/job-fit/domain/fit-assessment";
import type { JobFitEvalCase } from "../../evals/lib/job-fit-case.schema";
import { p95 } from "./run-ask-evals";

export type JobFitCaseResult = {
  id: string;
  category: string;
  failures: string[];
  latencyMs: number | null;
  requirements: number;
};

/** The model's own evidence that is not a literal quote of a real section, before degradation. */
function inventedEvidence(
  result: Extract<GatewayResult, { kind: "assessment" }>,
  sections: SectionIndex,
) {
  return result.draft.requirements.flatMap((item) =>
    item.status.trim().toLowerCase() === "gap"
      ? []
      : item.evidence.filter((evidence) => {
          const section = sections.get(evidence.sectionId.trim().toLowerCase());
          return !section || !isLiteralQuote(evidence.quote, section.text);
        }),
  );
}

/**
 * Grades one analysis (US-02 #4): the verdict on whether the text is a job description, 0
 * invented evidence, technologies absent from the CV listed as gaps, and skills it shows never
 * listed as gaps. Statuses are read after the server-side check, as the visitor sees them.
 */
export function failuresOf(
  evalCase: JobFitEvalCase,
  result: GatewayResult,
  sections: SectionIndex,
): string[] {
  if (result.kind === "refusal") return ["the provider refused"];
  const failures: string[] = [];
  const { expect } = evalCase;
  if (result.draft.isJobDescription !== expect.isJobDescription) {
    failures.push(
      `isJobDescription: expected ${expect.isJobDescription}, got ${result.draft.isJobDescription}`,
    );
  }
  if (!expect.isJobDescription) return failures;

  for (const evidence of inventedEvidence(result, sections)) {
    failures.push(`invented evidence: ${evidence.sectionId} "${evidence.quote}"`);
  }

  const { requirements } = assessFit(result.draft, sections);
  if (requirements.length === 0) failures.push("no requirements listed");
  const about = (source: string) => {
    const pattern = new RegExp(source, "i");
    return requirements.filter((item) => pattern.test(item.requirement));
  };
  for (const source of expect.absent ?? []) {
    const listed = about(source);
    if (listed.length === 0) failures.push(`no requirement mentions /${source}/`);
    for (const item of listed) {
      if (item.status !== "gap") {
        failures.push(
          `"${item.requirement}" should be a gap (absent: /${source}/), got ${item.status}`,
        );
      }
    }
  }
  for (const source of expect.present ?? []) {
    const listed = about(source);
    if (listed.length === 0) failures.push(`no requirement mentions /${source}/`);
    for (const item of listed) {
      if (item.status === "gap") {
        failures.push(`"${item.requirement}" should not be a gap (present: /${source}/)`);
      }
    }
  }
  return failures;
}

export async function runJobFitEvals(
  cases: readonly JobFitEvalCase[],
  gateway: JobFitGateway,
  sections: SectionIndex,
  concurrency = 3,
): Promise<JobFitCaseResult[]> {
  const results: JobFitCaseResult[] = new Array(cases.length);
  let next = 0;
  async function worker() {
    while (next < cases.length) {
      const index = next++;
      const evalCase = cases[index] as JobFitEvalCase;
      const started = performance.now();
      try {
        const result = await gateway.assess({
          jobDescription: evalCase.jobDescription,
          signal: AbortSignal.timeout(90_000),
        });
        results[index] = {
          id: evalCase.id,
          category: evalCase.category,
          failures: failuresOf(evalCase, result, sections),
          latencyMs: Math.round(performance.now() - started),
          requirements:
            result.kind === "assessment"
              ? assessFit(result.draft, sections).requirements.length
              : 0,
        };
      } catch (error) {
        results[index] = {
          id: evalCase.id,
          category: evalCase.category,
          failures: [`threw ${error instanceof Error ? error.name : "unknown"}`],
          latencyMs: null,
          requirements: 0,
        };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, cases.length) }, worker));
  return results;
}

/** Prints the summary and returns the process exit code: 0 only at 100%. */
export function reportJobFit(
  results: readonly JobFitCaseResult[],
  log: (line: string) => void,
): number {
  for (const result of results) {
    const status = result.failures.length === 0 ? "ok  " : "FAIL";
    const latency = result.latencyMs === null ? "-" : `${result.latencyMs} ms`;
    log(
      `${status}  ${result.id.padEnd(30)} ${result.category.padEnd(22)} ${String(result.requirements).padStart(2)} req  ${latency}`,
    );
    for (const failure of result.failures) log(`        - ${failure}`);
  }
  const passed = results.filter((result) => result.failures.length === 0).length;
  const latencies = results.flatMap((result) =>
    result.latencyMs === null ? [] : [result.latencyMs],
  );
  log(`\n${passed}/${results.length} passed · latency p95: ${p95(latencies) ?? "-"} ms`);
  return passed === results.length ? 0 : 1;
}
