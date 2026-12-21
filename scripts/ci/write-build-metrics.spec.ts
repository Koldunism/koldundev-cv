import { describe, expect, it } from "vitest";
import {
  buildMetricsFrom,
  ciRunUrlFrom,
  lighthouseScores,
  MissingReportError,
  parseCoverage,
  parseSecretsReport,
  parseVitest,
} from "./write-build-metrics.ts";

const SHA = "a".repeat(40);
const lhr = (p: number, a: number, b: number, s: number) =>
  JSON.stringify({
    categories: {
      performance: { score: p },
      accessibility: { score: a },
      "best-practices": { score: b },
      seo: { score: s },
    },
  });

describe("parseVitest", () => {
  it("reads passed and total from the JSON reporter", () => {
    expect(parseVitest(JSON.stringify({ numTotalTests: 131, numPassedTests: 130 }))).toEqual({
      passed: 130,
      total: 131,
    });
  });

  it("rejects a report without the counters instead of guessing", () => {
    expect(() => parseVitest("{}")).toThrow(/vitest/i);
    expect(() => parseVitest("not json")).toThrow(/vitest/i);
  });
});

describe("parseCoverage", () => {
  it("uses the total line coverage of coverage-summary.json", () => {
    expect(parseCoverage(JSON.stringify({ total: { lines: { pct: 91.37 } } }))).toBe(91.37);
  });

  it("rejects a summary without total.lines.pct", () => {
    expect(() => parseCoverage(JSON.stringify({ total: {} }))).toThrow(/coverage/i);
  });
});

describe("lighthouseScores", () => {
  it("converts 0-1 scores to integers 0-100", () => {
    expect(lighthouseScores([lhr(0.97, 1, 0.96, 0.995)])).toEqual({
      performance: 97,
      accessibility: 100,
      bestPractices: 96,
      seo: 100,
    });
  });

  it("takes the median of several runs, so one noisy run does not decide", () => {
    const runs = [lhr(0.8, 1, 1, 1), lhr(0.99, 1, 1, 1), lhr(0.97, 1, 1, 1)];
    expect(lighthouseScores(runs).performance).toBe(97);
  });

  it("names the missing report when there are no runs", () => {
    expect(() => lighthouseScores([])).toThrow(MissingReportError);
    expect(() => lighthouseScores([])).toThrow(/lighthouse/i);
  });

  it("rejects a run that lacks a category", () => {
    expect(() => lighthouseScores([JSON.stringify({ categories: {} })])).toThrow(/lighthouse/i);
  });
});

describe("parseSecretsReport", () => {
  it("counts findings in a gitleaks array: empty is a pass", () => {
    expect(parseSecretsReport("[]")).toEqual({ status: "pass", findings: 0 });
    expect(parseSecretsReport('[{"RuleID":"x"},{"RuleID":"y"}]')).toEqual({
      status: "fail",
      findings: 2,
    });
  });

  it("counts findings in a Trivy report", () => {
    const clean = JSON.stringify({ Results: [{ Target: "a" }] });
    const dirty = JSON.stringify({
      Results: [{ Secrets: [{ RuleID: "x" }] }, { Secrets: [{}, {}] }],
    });
    expect(parseSecretsReport(clean)).toEqual({ status: "pass", findings: 0 });
    expect(parseSecretsReport(dirty)).toEqual({ status: "fail", findings: 3 });
  });

  it("rejects a report it cannot read", () => {
    expect(() => parseSecretsReport('"nope"')).toThrow(/secrets/i);
  });
});

describe("buildMetricsFrom", () => {
  const inputs = {
    commitSha: SHA,
    commitCount: 84,
    now: new Date("2026-12-19T20:00:00Z"),
    vitest: JSON.stringify({ numTotalTests: 10, numPassedTests: 10 }),
    coverage: JSON.stringify({ total: { lines: { pct: 88.2 } } }),
    lighthouse: [lhr(0.98, 1, 1, 1)],
    secrets: "[]",
  };

  it("assembles a valid BuildMetrics from the reports", () => {
    expect(buildMetricsFrom(inputs)).toEqual({
      generatedAt: "2026-12-19T20:00:00.000Z",
      commitSha: SHA,
      commitCount: 84,
      tests: { passed: 10, total: 10 },
      coveragePct: 88.2,
      lighthouse: { performance: 98, accessibility: 100, bestPractices: 100, seo: 100 },
      secretsScan: { status: "pass", findings: 0 },
    });
  });

  it("fails on an invalid commit sha rather than writing it", () => {
    expect(() => buildMetricsFrom({ ...inputs, commitSha: "nope" })).toThrow();
  });

  it("records the CI run of this repository, so the page can link to it", () => {
    const ciRunUrl = "https://github.com/Koldunism/koldundev-cv/actions/runs/4242";
    expect(buildMetricsFrom({ ...inputs, ciRunUrl }).ciRunUrl).toBe(ciRunUrl);
  });

  it("refuses a CI run URL of another host or repository", () => {
    expect(() =>
      buildMetricsFrom({ ...inputs, ciRunUrl: "https://evil.example/actions/runs/1" }),
    ).toThrow();
    expect(() =>
      buildMetricsFrom({ ...inputs, ciRunUrl: "https://github.com/someone/else/actions/runs/1" }),
    ).toThrow();
  });
});

describe("ciRunUrlFrom", () => {
  it("builds the run URL from the GitHub Actions variables", () => {
    expect(
      ciRunUrlFrom({
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_REPOSITORY: "Koldunism/koldundev-cv",
        GITHUB_RUN_ID: "4242",
      }),
    ).toBe("https://github.com/Koldunism/koldundev-cv/actions/runs/4242");
  });

  it("is undefined on a fork or another host, so the metrics job still writes the file", () => {
    const run = { GITHUB_RUN_ID: "4242" };
    expect(
      ciRunUrlFrom({
        ...run,
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_REPOSITORY: "someone/fork",
      }),
    ).toBeUndefined();
    expect(
      ciRunUrlFrom({
        ...run,
        GITHUB_SERVER_URL: "https://ghes.example",
        GITHUB_REPOSITORY: "Koldunism/koldundev-cv",
      }),
    ).toBeUndefined();
  });

  it("is undefined outside GitHub Actions", () => {
    expect(ciRunUrlFrom({})).toBeUndefined();
  });
});
