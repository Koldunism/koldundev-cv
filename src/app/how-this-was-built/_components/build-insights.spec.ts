import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BuildInsightsView } from "@/modules/build-insights/application/build-insights-view";
import type { TimelineRow } from "@/modules/build-insights/application/build-timeline";
import { BuildInsights } from "./build-insights";

const row = (n: string, name: string, extra: Partial<TimelineRow> = {}): TimelineRow => ({
  n,
  name,
  skills: ["/skill"],
  docs: [
    {
      label: `${name.toLowerCase()}.md`,
      href: `https://github.com/Koldunism/koldundev-cv/blob/main/docs/${n}.md`,
      artifact: "prd",
    },
  ],
  notRun: false,
  meta: { day: 1, date: "2026-12-19", sha7: "03d486d" },
  ...extra,
});

const timeline: TimelineRow[] = [
  row("01", "Discovery"),
  row("02", "Product"),
  row("03", "UX"),
  row("04", "Architecture"),
  row("05", "Implementation", { docs: [], notRun: true, meta: null }),
  row("06", "Quality & Security", { docs: [], meta: null, evidence: "ci-metrics" }),
  row("07", "Ops", { meta: { day: null, date: "2027-01-10", sha7: "ccccccc" } }),
];

const ok: BuildInsightsView = {
  days: [
    { label: "Day 1", date: "2026-12-19", value: "13h · 42 commits" },
    { label: "Day 2", date: "2026-12-21", value: "6h · 9 commits" },
  ],
  total: { days: "2 working days", value: "19h · 51 commits" },
  timeline,
  metrics: {
    status: "ok",
    rows: [
      { label: "Tests", value: "341 / 341 passed" },
      { label: "Secrets scan", value: "✓ pass", tone: "success" },
    ],
    generated: "Generated 2026-12-21 18:57 UTC from commit a2a3c9d",
    ciRunUrl: "https://github.com/Koldunism/koldundev-cv/actions/runs/1",
    generatedAt: "2026-12-21T18:57:53.735Z",
  },
};

const render = (view: BuildInsightsView) => {
  const html = renderToStaticMarkup(createElement(BuildInsights, { view, documentId: "JGP-CV" }));
  return { html, text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") };
};

describe("BuildInsights", () => {
  it("has a single h1 and the seven phases in order", () => {
    const { html, text } = render(ok);
    expect(html.match(/<h1/g)).toHaveLength(1);
    const names = timeline.map((phase) => phase.name.replace("&", "&amp;"));
    const positions = names.map((name) => html.indexOf(name));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(text).toContain("Day 1 · 2026-12-19 · 03d486d");
    expect(text).toContain("2027-01-10 · ccccccc");
  });

  it("shows a phase that has not run yet without any link", () => {
    const { html } = render(ok);
    const item = html.slice(html.indexOf("Implementation"), html.indexOf("Quality &amp; Security"));
    expect(item).toContain("Not run yet");
    expect(item).not.toContain("<a");
  });

  it("opens every external link in a new tab, announced to screen readers", () => {
    const { html } = render(ok);
    const external = [...html.matchAll(/<a [^>]*href="https:[^"]+"[^>]*>/g)].map((m) => m[0]);
    expect(external.length).toBeGreaterThan(0);
    for (const tag of external) {
      expect(tag).toContain('target="_blank"');
      expect(tag).toContain('rel="noopener noreferrer"');
    }
    expect(html).toContain("(opens in a new tab)");
  });

  it("points phase 06 to the CI metrics of the page", () => {
    const { html } = render(ok);
    expect(html).toContain('href="#ci-metrics"');
    expect(html).toContain('id="ci-metrics"');
  });

  it("shows the CI metrics, the generation line and the link to the run", () => {
    const { html, text } = render(ok);
    expect(text).toContain("341 / 341 passed");
    expect(text).toContain("Generated 2026-12-21 18:57 UTC from commit a2a3c9d");
    expect(html).toContain('href="https://github.com/Koldunism/koldundev-cv/actions/runs/1"');
    expect(text).not.toContain("Last updated");
  });

  it("leaves the age of the metrics to the browser: a static page cannot know it", () => {
    if (ok.metrics.status === "absent") throw new Error("fixture must have metrics");
    const old = { ...ok, metrics: { ...ok.metrics, generatedAt: "2020-01-01T00:00:00.000Z" } };
    expect(render(old).text).not.toContain("Last updated");
  });

  it("shows the empty state without any number when there are no metrics", () => {
    const { text } = render({ ...ok, metrics: { status: "absent" } });
    expect(text).toContain("Metrics appear after the first CI run.");
    expect(text).not.toContain("passed");
  });

  it("omits the working days without git history", () => {
    const { text } = render({ ...ok, days: [], total: null });
    expect(text).not.toContain("working days");
    expect(text).toContain("Discovery");
  });

  it("counts the suite's skills and the phases of the timeline", () => {
    expect(render(ok).text).toContain("(19 skills, 7 phases)");
  });

  it("closes with the privacy line and its link, like every page that measures", () => {
    const { html } = render(ok);
    expect(html).toContain('data-testid="privacy-line"');
    expect(html).toContain('href="/privacy"');
  });
});
