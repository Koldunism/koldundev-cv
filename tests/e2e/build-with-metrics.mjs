// Production build with fixed CI metrics, so the E2E suite sees the table and not only the empty
// state. A real build-metrics.json of the developer is put back afterwards.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const FILE = "build-metrics.json";
const metrics = {
  generatedAt: "2026-12-21T18:57:53.735Z",
  commitSha: "a2a3c9d39bbf68f6c9ff74fdcc58a66a7f19feaf",
  commitCount: 51,
  tests: { passed: 340, total: 341 },
  coveragePct: 63.79,
  lighthouse: { performance: 99, accessibility: 100, bestPractices: 96, seo: 100 },
  secretsScan: { status: "pass", findings: 0 },
};

const previous = existsSync(FILE) ? readFileSync(FILE) : null;
writeFileSync(FILE, JSON.stringify(metrics));
try {
  execSync("pnpm build", { stdio: "inherit" });
} finally {
  if (previous) writeFileSync(FILE, previous);
  else rmSync(FILE);
}
