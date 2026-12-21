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
const NOW = new Date("2026-12-22T10:00:00Z");

describe("readBuildMetrics", () => {
  it("returns the metrics of the last CI run", () => {
    expect(readBuildMetrics(() => JSON.stringify(metrics), NOW)).toEqual({ status: "ok", metrics });
  });

  it("marks metrics older than 30 days as stale", () => {
    const later = new Date("2027-01-21T19:00:00Z");
    expect(readBuildMetrics(() => JSON.stringify(metrics), later)).toMatchObject({
      status: "stale",
    });
    const day30 = new Date("2027-01-20T18:57:00Z");
    expect(readBuildMetrics(() => JSON.stringify(metrics), day30)).toMatchObject({ status: "ok" });
  });

  it("is absent without the file (a PR preview), without failing", () => {
    expect(readBuildMetrics(() => null, NOW)).toEqual({ status: "absent" });
  });

  it("is absent with an invalid file and warns with the first invalid field", () => {
    const warn = vi.fn();
    const invalid = JSON.stringify({ ...metrics, coveragePct: "abc" });
    expect(readBuildMetrics(() => invalid, NOW, warn)).toEqual({ status: "absent" });
    expect(warn).toHaveBeenCalledWith("build-metrics.json invalid: coveragePct");
  });

  it("is absent with a file that is not JSON", () => {
    const warn = vi.fn();
    expect(readBuildMetrics(() => "{nope", NOW, warn)).toEqual({ status: "absent" });
    expect(warn).toHaveBeenCalledWith("build-metrics.json invalid: not JSON");
  });
});
