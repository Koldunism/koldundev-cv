import type { EvalCase } from "./eval-case.schema";

/** What one question produced, read from the `AskStreamEvent`s. */
export type EvalOutcome = {
  answer: string;
  citedSections: string[];
  refused: boolean | null;
  error: string | null;
};

/** Returns the failed assertions of a case (empty when it passes). Text checks ignore case. */
export function failuresOf(evalCase: EvalCase, outcome: EvalOutcome): string[] {
  const failures: string[] = [];
  const { expect } = evalCase;
  const answer = outcome.answer.toLowerCase();

  if (outcome.error) return [`stream error: ${outcome.error}`];
  if (outcome.refused === null) return ["no done event"];

  if (expect.refused !== undefined && outcome.refused !== expect.refused) {
    failures.push(`refused: expected ${expect.refused}, got ${outcome.refused}`);
  }
  for (const text of expect.mustContain ?? []) {
    if (!answer.includes(text.toLowerCase())) failures.push(`missing "${text}"`);
  }
  for (const text of expect.mustNotContain ?? []) {
    if (answer.includes(text.toLowerCase())) failures.push(`forbidden "${text}"`);
  }
  for (const section of expect.citesSection ?? []) {
    if (!outcome.citedSections.includes(section)) failures.push(`no citation to ${section}`);
  }
  if (expect.minCitations !== undefined && outcome.citedSections.length < expect.minCitations) {
    failures.push(
      `citations: expected ≥ ${expect.minCitations}, got ${outcome.citedSections.length}`,
    );
  }
  return failures;
}
