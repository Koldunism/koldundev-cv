import type { BuildMetrics, BuildMetricsState } from "../domain/build-metrics.schema";
import type { WorkingDays } from "../domain/working-days";
import { REPO_URL, type TimelineRow } from "./build-timeline";

export type MetricRow = { label: string; value: string; tone?: "success" | "danger" };

export type MetricsView =
  | {
      status: "ok" | "stale";
      rows: MetricRow[];
      generated: string;
      ciRunUrl: string;
      /** Date of the last metrics, shown only when they are stale. */
      lastUpdated: string | null;
    }
  | { status: "absent" };

/** Everything "How this was built" renders: plain strings and links, nothing from disk. */
export type BuildInsightsView = {
  days: { label: string; date: string; value: string }[];
  total: { days: string; value: string } | null;
  timeline: TimelineRow[];
  metrics: MetricsView;
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function rowsOf(metrics: BuildMetrics): MetricRow[] {
  const { lighthouse: lh, secretsScan: scan } = metrics;
  return [
    { label: "Commits", value: String(metrics.commitCount) },
    { label: "Tests", value: `${metrics.tests.passed} / ${metrics.tests.total} passed` },
    { label: "Coverage", value: `${metrics.coveragePct.toFixed(1)}%` },
    {
      label: "Lighthouse",
      value: `Performance ${lh.performance} · Accessibility ${lh.accessibility} · Best practices ${lh.bestPractices} · SEO ${lh.seo}`,
    },
    scan.status === "pass"
      ? { label: "Secrets scan", value: "✓ pass", tone: "success" }
      : {
          label: "Secrets scan",
          value: `✕ ${plural(scan.findings, "finding", "findings")}`,
          tone: "danger",
        },
  ];
}

function metricsView(state: BuildMetricsState): MetricsView {
  if (state.status === "absent") return { status: "absent" };
  const { metrics } = state;
  const iso = metrics.generatedAt;
  return {
    status: state.status,
    rows: rowsOf(metrics),
    generated: `Generated ${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC from commit ${metrics.commitSha.slice(0, 7)}`,
    ciRunUrl: metrics.ciRunUrl ?? `${REPO_URL}/actions`,
    lastUpdated: state.status === "stale" ? iso.slice(0, 10) : null,
  };
}

export function toBuildInsightsView(input: {
  history: WorkingDays | null;
  timeline: TimelineRow[];
  metrics: BuildMetricsState;
}): BuildInsightsView {
  const { history } = input;
  const days =
    history?.days.map((day) => ({
      label: `Day ${day.n}`,
      date: day.date,
      value: `${day.hours}h · ${plural(day.commits, "commit", "commits")}`,
    })) ?? [];
  const total =
    history && history.days.length > 0
      ? {
          days: plural(history.days.length, "working day", "working days"),
          value: `${history.totalHours}h · ${plural(history.totalCommits, "commit", "commits")}`,
        }
      : null;
  return { days, total, timeline: input.timeline, metrics: metricsView(input.metrics) };
}
