import { describe, expect, it } from "vitest";
import type { BuildMetrics } from "../domain/build-metrics.schema";
import type { WorkingDays } from "../domain/working-days";
import { toBuildInsightsView } from "./build-insights-view";

const history: WorkingDays = {
  days: [
    { n: 1, date: "2026-12-19", hours: 13, commits: 42 },
    { n: 2, date: "2026-12-21", hours: 6, commits: 9 },
  ],
  totalHours: 19,
  totalCommits: 51,
};

const metrics: BuildMetrics = {
  generatedAt: "2026-12-21T18:57:53.735Z",
  commitSha: "a2a3c9d39bbf68f6c9ff74fdcc58a66a7f19feaf",
  commitCount: 51,
  tests: { passed: 341, total: 341 },
  coveragePct: 63.79,
  lighthouse: { performance: 99, accessibility: 100, bestPractices: 96, seo: 100 },
  secretsScan: { status: "pass", findings: 0 },
  ciRunUrl: "https://github.com/Koldunism/koldundev-cv/actions/runs/4242",
};

describe("toBuildInsightsView", () => {
  it("formats the CI metrics as the table of the design", () => {
    const view = toBuildInsightsView({ history, timeline: [], metrics: { status: "ok", metrics } });
    expect(view.metrics).toEqual({
      status: "ok",
      rows: [
        { label: "Commits", value: "51" },
        { label: "Tests", value: "341 / 341 passed" },
        { label: "Coverage", value: "63.8%" },
        {
          label: "Lighthouse",
          value: "Performance 99 · Accessibility 100 · Best practices 96 · SEO 100",
        },
        { label: "Secrets scan", value: "✓ pass", tone: "success" },
      ],
      generated: "Generated 2026-12-21 18:57 UTC from commit a2a3c9d",
      ciRunUrl: "https://github.com/Koldunism/koldundev-cv/actions/runs/4242",
      lastUpdated: null,
    });
  });

  it("shows the findings of a failed secrets scan", () => {
    const failed = { ...metrics, secretsScan: { status: "fail" as const, findings: 2 } };
    const view = toBuildInsightsView({
      history,
      timeline: [],
      metrics: { status: "ok", metrics: failed },
    });
    expect(view.metrics.status === "ok" && view.metrics.rows.at(-1)).toEqual({
      label: "Secrets scan",
      value: "✕ 2 findings",
      tone: "danger",
    });
  });

  it("dates stale metrics and falls back to the Actions page without a run URL", () => {
    const { ciRunUrl: _omit, ...withoutRun } = metrics;
    const view = toBuildInsightsView({
      history,
      timeline: [],
      metrics: { status: "stale", metrics: withoutRun },
    });
    expect(view.metrics).toMatchObject({
      status: "stale",
      lastUpdated: "2026-12-21",
      ciRunUrl: "https://github.com/Koldunism/koldundev-cv/actions",
    });
  });

  it("passes the absent state through with no figure", () => {
    const view = toBuildInsightsView({ history, timeline: [], metrics: { status: "absent" } });
    expect(view.metrics).toEqual({ status: "absent" });
  });

  it("summarizes the working days", () => {
    const view = toBuildInsightsView({ history, timeline: [], metrics: { status: "absent" } });
    expect(view.days).toEqual([
      { label: "Day 1", date: "2026-12-19", value: "13h · 42 commits" },
      { label: "Day 2", date: "2026-12-21", value: "6h · 9 commits" },
    ]);
    expect(view.total).toEqual({ days: "2 working days", value: "19h · 51 commits" });
  });

  it("has no working days without git history", () => {
    const view = toBuildInsightsView({
      history: null,
      timeline: [],
      metrics: { status: "absent" },
    });
    expect(view.days).toEqual([]);
    expect(view.total).toBeNull();
  });
});
