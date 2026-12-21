import { describe, expect, it } from "vitest";
import { formatBuildStat } from "./build-hours";
import type { WorkingDays } from "./working-days";

const days = (count: number, totalHours: number): WorkingDays => ({
  days: Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    date: `2026-12-${String(19 + i).padStart(2, "0")}`,
    hours: 0,
    commits: 1,
  })),
  totalHours,
  totalCommits: count,
});

describe("formatBuildStat", () => {
  it("shows the working hours and the number of working days", () => {
    expect(formatBuildStat(days(2, 19))).toEqual({
      figure: "19h",
      caption: "Built in 19h over 2 working days, AI-first",
    });
  });

  it("uses the singular for one working day", () => {
    expect(formatBuildStat(days(1, 11))?.caption).toBe("Built in 11h over 1 working day, AI-first");
  });

  it("never claims a weekend: it counts working days, not calendar days", () => {
    expect(formatBuildStat(days(2, 19))?.caption).not.toMatch(/weekend|saturday|sunday/i);
  });

  it("returns null without history, so ImpactStats shows only the static figures", () => {
    expect(formatBuildStat(null)).toBeNull();
    expect(formatBuildStat(days(0, 0))).toBeNull();
  });

  it("keeps the figure within the 4 characters the CV schema allows, or omits it", () => {
    expect(formatBuildStat(days(40, 999))?.figure).toBe("999h");
    expect(formatBuildStat(days(41, 1000))).toBeNull();
  });
});
