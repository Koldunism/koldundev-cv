/**
 * Decides whether the CI evals job calls the real model (ADR-004 §6): only when a push changes
 * something that can change an answer. Any doubt (no previous commit, unreadable diff) means run.
 *
 *   node scripts/evals/should-run-evals.ts <before-sha> <after-sha>   → prints run=true|false
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** Paths whose changes can change what Ask or Job Fit answers. */
export const ANSWER_AFFECTING_PATHS = [
  "src/modules/ask/",
  "src/modules/job-fit/",
  "src/modules/profile/",
  "src/shared/contracts/",
  "evals/",
  "scripts/evals/",
  "package.json",
  "pnpm-lock.yaml",
] as const;

const NO_COMMIT = /^0+$/;

export function affectsAnswers(changedPaths: readonly string[]): boolean {
  return changedPaths.some((path) =>
    ANSWER_AFFECTING_PATHS.some((prefix) =>
      prefix.endsWith("/") ? path.startsWith(prefix) : path === prefix,
    ),
  );
}

export function shouldRunEvals(
  before: string | undefined,
  after: string,
  diff: (before: string, after: string) => string[],
): boolean {
  if (!before || NO_COMMIT.test(before)) return true;
  try {
    return affectsAnswers(diff(before, after));
  } catch {
    return true;
  }
}

function gitDiff(before: string, after: string): string[] {
  return execFileSync("git", ["diff", "--name-only", before, after], { encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [before, after = "HEAD"] = process.argv.slice(2);
  console.log(`run=${shouldRunEvals(before, after, gitDiff)}`);
}
