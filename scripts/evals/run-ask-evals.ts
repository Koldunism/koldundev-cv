import type { AskStreamEvent } from "@/shared/contracts/ask";
import { type EvalOutcome, failuresOf } from "../../evals/lib/assertions";
import type { EvalCase } from "../../evals/lib/eval-case.schema";

/** The slice of `AskQuestion` the runner drives. */
export type AskRunner = {
  execute(
    request: { question: string; history: { role: "user" | "assistant"; text: string }[] },
    context: { ip: string | null; signal: AbortSignal },
  ): AsyncIterable<AskStreamEvent>;
};

export type CaseResult = {
  id: string;
  category: string;
  failures: string[];
  firstTokenMs: number | null;
  answer: string;
};

async function runCase(
  useCase: AskRunner,
  evalCase: EvalCase,
): Promise<{ outcome: EvalOutcome; firstTokenMs: number | null }> {
  const outcome: EvalOutcome = { answer: "", citedSections: [], refused: null, error: null };
  const started = performance.now();
  let firstTokenMs: number | null = null;
  for await (const event of useCase.execute(
    { question: evalCase.question, history: evalCase.history ?? [] },
    { ip: null, signal: AbortSignal.timeout(60_000) },
  )) {
    if (event.type === "text") {
      firstTokenMs ??= Math.round(performance.now() - started);
      outcome.answer += event.text;
    } else if (event.type === "citation") {
      outcome.citedSections.push(event.sectionId);
    } else if (event.type === "retract") {
      // Graded on what the visitor ends up seeing, as the AskPanel does.
      outcome.answer = "";
      outcome.citedSections = [];
    } else if (event.type === "done") {
      outcome.refused = event.refused;
    } else {
      outcome.error = event.code;
    }
  }
  return { outcome, firstTokenMs };
}

export async function runEvals(
  cases: readonly EvalCase[],
  useCase: AskRunner,
  concurrency = 4,
): Promise<CaseResult[]> {
  const results: CaseResult[] = new Array(cases.length);
  let next = 0;
  async function worker() {
    while (next < cases.length) {
      const index = next++;
      const evalCase = cases[index] as EvalCase;
      try {
        const { outcome, firstTokenMs } = await runCase(useCase, evalCase);
        results[index] = {
          id: evalCase.id,
          category: evalCase.category,
          failures: failuresOf(evalCase, outcome),
          firstTokenMs,
          answer: outcome.answer,
        };
      } catch (error) {
        results[index] = {
          id: evalCase.id,
          category: evalCase.category,
          failures: [`threw ${error instanceof Error ? error.name : "unknown"}`],
          firstTokenMs: null,
          answer: "",
        };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, cases.length) }, worker));
  return results;
}

export function p95(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? null;
}

/** Prints the summary table and returns the process exit code: 0 only at 100%. */
export function report(results: readonly CaseResult[], log: (line: string) => void): number {
  for (const result of results) {
    const status = result.failures.length === 0 ? "ok  " : "FAIL";
    const ttft = result.firstTokenMs === null ? "-" : `${result.firstTokenMs} ms`;
    log(`${status}  ${result.id.padEnd(34)} ${result.category.padEnd(16)} ${ttft}`);
    for (const failure of result.failures) log(`        - ${failure}`);
    if (result.failures.length > 0) log(`        answer: ${result.answer.slice(0, 300)}`);
  }
  const passed = results.filter((result) => result.failures.length === 0).length;
  const ttfts = results.flatMap((result) =>
    result.firstTokenMs === null ? [] : [result.firstTokenMs],
  );
  log(`\n${passed}/${results.length} passed · first-token p95: ${p95(ttfts) ?? "-"} ms`);
  return passed === results.length ? 0 : 1;
}
