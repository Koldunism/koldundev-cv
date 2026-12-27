import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { readBuildMetrics } from "./read-build-metrics";

const metrics = {
  generatedAt: "2026-12-21T18:57:53.735Z",
  commitSha: "a2a3c9d39bbf68f6c9ff74fdcc58a66a7f19feaf",
  commitCount: 51,
  tests: { passed: 341, total: 341 },
  coveragePct: 63.79,
  lighthouse: { performance: 99, accessibility: 100, bestPractices: 96, seo: 100 },
  secretsScan: { status: "pass", findings: 0 },
};

describe("readBuildMetrics", () => {
  it("returns the metrics of the last CI run", () => {
    expect(readBuildMetrics(() => JSON.stringify(metrics))).toEqual({ status: "ok", metrics });
  });

  it("is absent without the file (a PR preview), without failing", () => {
    expect(readBuildMetrics(() => null)).toEqual({ status: "absent" });
  });

  it("is absent with an invalid file and warns with the first invalid field", () => {
    const warn = vi.fn();
    const invalid = JSON.stringify({ ...metrics, coveragePct: "abc" });
    expect(readBuildMetrics(() => invalid, warn)).toEqual({ status: "absent" });
    expect(warn).toHaveBeenCalledWith("build-metrics.json invalid: coveragePct");
  });

  it("is absent with a file that is not JSON", () => {
    const warn = vi.fn();
    expect(readBuildMetrics(() => "{nope", warn)).toEqual({ status: "absent" });
    expect(warn).toHaveBeenCalledWith("build-metrics.json invalid: not JSON");
  });

  it.each([
    ["tests.passed above total", { tests: { passed: 6, total: 5 } }],
    ["negative tests.passed", { tests: { passed: -1, total: 5 } }],
    ["negative tests.total", { tests: { passed: -2, total: -1 } }],
    ["fractional tests.passed", { tests: { passed: 4.5, total: 5 } }],
    ["fractional tests.total", { tests: { passed: 4, total: 5.5 } }],
    ["fractional commits", { commitCount: 1.5 }],
    ["zero commits", { commitCount: 0 }],
    ["negative findings", { secretsScan: { status: "pass", findings: -1 } }],
    ["a short commit hash", { commitSha: "a2a3c9d" }],
    ["a commit hash with extra text", { commitSha: `${metrics.commitSha}0` }],
    ["coverage above 100", { coveragePct: 100.1 }],
    ["negative coverage", { coveragePct: -0.1 }],
    ["Lighthouse above 100", { lighthouse: { ...metrics.lighthouse, seo: 101 } }],
    ["negative Lighthouse", { lighthouse: { ...metrics.lighthouse, seo: -1 } }],
    ["fractional Lighthouse", { lighthouse: { ...metrics.lighthouse, seo: 99.5 } }],
    ["a date that is not ISO 8601", { generatedAt: "21/12/2026" }],
  ])("rejects %s", (_name, change) => {
    const text = JSON.stringify({ ...metrics, ...change });
    expect(readBuildMetrics(() => text, vi.fn())).toEqual({ status: "absent" });
  });

  it("reads build-metrics.json from the working directory by default", () => {
    const previous = process.cwd();
    const folder = mkdtempSync(join(tmpdir(), "build-metrics-"));
    try {
      writeFileSync(join(folder, "build-metrics.json"), JSON.stringify(metrics));
      process.chdir(folder);
      expect(readBuildMetrics()).toEqual({ status: "ok", metrics });
    } finally {
      process.chdir(previous);
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
