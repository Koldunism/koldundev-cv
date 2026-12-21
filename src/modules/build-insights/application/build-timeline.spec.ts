import { describe, expect, it } from "vitest";
import type { WorkingDays } from "../domain/working-days";
import { buildTimeline, type TimelinePorts } from "./build-timeline";

const DAY1 = Math.floor(Date.parse("2026-12-19T12:00:00+01:00") / 1000);
const DAY2 = Math.floor(Date.parse("2026-12-21T15:00:00+01:00") / 1000);
const LATER = Math.floor(Date.parse("2027-01-10T10:00:00+01:00") / 1000);

const days: WorkingDays = {
  days: [
    { n: 1, date: "2026-12-19", hours: 13, commits: 42 },
    { n: 2, date: "2026-12-21", hours: 6, commits: 9 },
  ],
  totalHours: 19,
  totalCommits: 51,
};

/** Every path exists, folders hold 7 files, everything was added on Day 1 by 03d486d. */
function ports(overrides: Partial<TimelinePorts> = {}): TimelinePorts {
  return {
    exists: () => true,
    countFiles: () => 7,
    firstAdded: () => ({ sha7: "03d486d", time: DAY1 }),
    ...overrides,
  };
}

const row = (rows: ReturnType<typeof buildTimeline>, n: string) => {
  const found = rows.find((candidate) => candidate.n === n);
  if (!found) throw new Error(`phase ${n} missing`);
  return found;
};

describe("buildTimeline", () => {
  it("links each document on GitHub and dates the phase with Day N, date and short sha", () => {
    const discovery = row(buildTimeline(ports(), days), "01");
    expect(discovery.notRun).toBe(false);
    expect(discovery.docs).toEqual([
      {
        label: "idea-brief.md",
        href: "https://github.com/Koldunism/koldundev-cv/blob/main/docs/01-discovery/idea-brief.md",
        artifact: "idea_brief",
      },
      {
        label: "market-research.md",
        href: "https://github.com/Koldunism/koldundev-cv/blob/main/docs/01-discovery/market-research.md",
        artifact: "market_research",
      },
    ]);
    expect(discovery.meta).toEqual({ day: 1, date: "2026-12-19", sha7: "03d486d" });
  });

  it("links a folder as a tree and counts its files", () => {
    const architecture = row(buildTimeline(ports(), days), "04");
    expect(architecture.docs[1]).toEqual({
      label: "adrs/ · 7 ADRs",
      href: "https://github.com/Koldunism/koldundev-cv/tree/main/docs/03-architecture/adrs",
      artifact: "adr",
    });
  });

  it("uses the singular for a folder with one file", () => {
    const rows = buildTimeline(ports({ countFiles: () => 1 }), days);
    expect(row(rows, "05").docs[0]?.label).toBe("tasks/ · 1 task file");
  });

  it("shows a phase whose documents do not exist as not run yet, with no link", () => {
    const rows = buildTimeline(
      ports({ countFiles: (dir) => (dir === "docs/04-specs/tasks/" ? 0 : 7) }),
      days,
    );
    expect(row(rows, "05")).toMatchObject({ notRun: true, docs: [], meta: null });

    const missing = buildTimeline(
      ports({ exists: (path) => path !== "docs/05-release/publish-checklist.md" }),
      days,
    );
    expect(row(missing, "07")).toMatchObject({ notRun: true, docs: [] });
  });

  it("drops a single missing document but keeps the rest of the phase", () => {
    const rows = buildTimeline(ports({ exists: (path) => !path.endsWith("DESIGN.md") }), days);
    expect(row(rows, "03").docs.map((doc) => doc.label)).toEqual([
      "user-flows.md",
      "visual-directions.html",
    ]);
  });

  it("keeps the links without date or sha when git history is not available", () => {
    const rows = buildTimeline(ports({ firstAdded: () => null }), days);
    expect(row(rows, "02")).toMatchObject({ notRun: false, meta: null });
    expect(row(rows, "02").docs).toHaveLength(1);
  });

  it("never dates a phase from a shallow clone, whose only commit would look like the author", () => {
    // In a --depth 1 clone, git attributes every file to the single fetched commit.
    const rows = buildTimeline(
      ports({ firstAdded: () => ({ sha7: "104def6", time: DAY2 }) }),
      null,
    );
    for (const phase of rows) expect(phase.meta).toBeNull();
    expect(row(rows, "02").docs).toHaveLength(1);
  });

  it("dates a phase with the oldest of its documents", () => {
    const rows = buildTimeline(
      ports({
        firstAdded: (path) =>
          path.endsWith("idea-brief.md")
            ? { sha7: "bbbbbbb", time: DAY2 }
            : { sha7: "aaaaaaa", time: DAY1 },
      }),
      days,
    );
    expect(row(rows, "01").meta).toEqual({ day: 1, date: "2026-12-19", sha7: "aaaaaaa" });
  });

  it("gives no day number to a document added after the v1 freeze, only its date", () => {
    const rows = buildTimeline(
      ports({ firstAdded: () => ({ sha7: "ccccccc", time: LATER }) }),
      days,
    );
    expect(row(rows, "02").meta).toEqual({ day: null, date: "2027-01-10", sha7: "ccccccc" });
  });

  it("points phase 06 to the CI metrics instead of a document", () => {
    expect(row(buildTimeline(ports(), days), "06")).toMatchObject({
      evidence: "ci-metrics",
      notRun: false,
      docs: [],
      meta: null,
    });
  });
});
