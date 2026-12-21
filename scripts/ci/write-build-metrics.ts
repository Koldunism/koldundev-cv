/**
 * Writes `build-metrics.json` from the reports of one CI run. Every figure comes from a report;
 * a missing or unreadable report stops the run with its name (exit 1), nothing is invented.
 *
 *   node scripts/ci/write-build-metrics.ts --vitest vitest.json --coverage coverage-summary.json \
 *     --lighthouse .lighthouseci --secrets trivy-secrets.json [--out build-metrics.json]
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  type BuildMetrics,
  BuildMetricsSchema,
} from "../../src/modules/build-insights/domain/build-metrics.schema.ts";

export class MissingReportError extends Error {}

function json(text: string, report: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new MissingReportError(`The ${report} report is not valid JSON`);
  }
}

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

export function parseVitest(text: string): { passed: number; total: number } {
  const report = record(json(text, "vitest"));
  const { numPassedTests: passed, numTotalTests: total } = report;
  if (typeof passed !== "number" || typeof total !== "number") {
    throw new MissingReportError("The vitest report has no numPassedTests/numTotalTests");
  }
  return { passed, total };
}

export function parseCoverage(text: string): number {
  const pct = record(record(record(json(text, "coverage")).total).lines).pct;
  if (typeof pct !== "number") {
    throw new MissingReportError("The coverage summary has no total.lines.pct");
  }
  return pct;
}

const CATEGORIES = [
  ["performance", "performance"],
  ["accessibility", "accessibility"],
  ["bestPractices", "best-practices"],
  ["seo", "seo"],
] as const;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[middle] as number)
    : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
}

/** Median over the runs of each category, 0–1 turned into an integer 0–100. */
export function lighthouseScores(reports: string[]): BuildMetrics["lighthouse"] {
  if (reports.length === 0) throw new MissingReportError("No lighthouse reports found");
  const runs = reports.map((text) => record(record(json(text, "lighthouse")).categories));
  const scores = Object.fromEntries(
    CATEGORIES.map(([key, category]) => {
      const values = runs.map((run) => record(run[category]).score);
      if (!values.every((score): score is number => typeof score === "number")) {
        throw new MissingReportError(`A lighthouse report has no score for ${category}`);
      }
      return [key, Math.round(median(values) * 100)];
    }),
  );
  return scores as BuildMetrics["lighthouse"];
}

/** Accepts a gitleaks report (an array of findings) or a Trivy one (`Results[].Secrets[]`). */
export function parseSecretsReport(text: string): BuildMetrics["secretsScan"] {
  const report = json(text, "secrets");
  let findings: number;
  if (Array.isArray(report)) {
    findings = report.length;
  } else if (Array.isArray(record(report).Results)) {
    findings = (record(report).Results as unknown[]).reduce<number>((total, result) => {
      const secrets = record(result).Secrets;
      return total + (Array.isArray(secrets) ? secrets.length : 0);
    }, 0);
  } else {
    throw new MissingReportError("The secrets report is neither a gitleaks nor a Trivy report");
  }
  return { status: findings === 0 ? "pass" : "fail", findings };
}

export type Inputs = {
  commitSha: string;
  commitCount: number;
  now: Date;
  vitest: string;
  coverage: string;
  lighthouse: string[];
  secrets: string;
  ciRunUrl?: string | undefined;
};

/**
 * The URL of the current run of this repository on github.com; undefined elsewhere (outside
 * Actions, a fork, GHES), so the page falls back to the Actions page instead of failing the job.
 */
export function ciRunUrlFrom(env: Record<string, string | undefined>): string | undefined {
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run } = env;
  const ours = server === "https://github.com" && repo === "Koldunism/koldundev-cv";
  return ours && run ? `${server}/${repo}/actions/runs/${run}` : undefined;
}

export function buildMetricsFrom(inputs: Inputs): BuildMetrics {
  return BuildMetricsSchema.parse({
    ...(inputs.ciRunUrl ? { ciRunUrl: inputs.ciRunUrl } : {}),
    generatedAt: inputs.now.toISOString(),
    commitSha: inputs.commitSha,
    commitCount: inputs.commitCount,
    tests: parseVitest(inputs.vitest),
    coveragePct: parseCoverage(inputs.coverage),
    lighthouse: lighthouseScores(inputs.lighthouse),
    secretsScan: parseSecretsReport(inputs.secrets),
  });
}

function readReport(path: string | undefined, name: string): string {
  if (!path || !existsSync(path))
    throw new MissingReportError(`Missing ${name} report: ${path ?? `--${name}`}`);
  return readFileSync(path, "utf8");
}

function main(): void {
  const { values } = parseArgs({
    options: {
      vitest: { type: "string" },
      coverage: { type: "string" },
      lighthouse: { type: "string" },
      secrets: { type: "string" },
      out: { type: "string", default: "build-metrics.json" },
    },
  });
  const lighthouseDir = values.lighthouse;
  if (!lighthouseDir || !existsSync(lighthouseDir)) {
    throw new MissingReportError(`Missing lighthouse reports: ${lighthouseDir ?? "--lighthouse"}`);
  }
  const lighthouse = readdirSync(lighthouseDir)
    .filter((name) => /^lhr-.*\.json$/.test(name))
    .map((name) => readFileSync(join(lighthouseDir, name), "utf8"));

  const metrics = buildMetricsFrom({
    commitSha:
      process.env.GITHUB_SHA ??
      execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    commitCount: Number(
      execFileSync("git", ["rev-list", "--count", "HEAD"], { encoding: "utf8" }).trim(),
    ),
    now: new Date(),
    vitest: readReport(values.vitest, "vitest"),
    coverage: readReport(values.coverage, "coverage"),
    lighthouse,
    secrets: readReport(values.secrets, "secrets"),
    ciRunUrl: ciRunUrlFrom(process.env),
  });
  writeFileSync(values.out ?? "build-metrics.json", `${JSON.stringify(metrics, null, 2)}\n`);
  console.log(
    `build-metrics.json: ${metrics.tests.passed}/${metrics.tests.total} tests, ${metrics.coveragePct}% coverage`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
