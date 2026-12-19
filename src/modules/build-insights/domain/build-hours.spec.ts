import { describe, expect, it } from "vitest";
import { formatBuildStat, hoursBetween } from "./build-hours";

describe("formatBuildStat", () => {
  it.each([
    [48, { figure: "48h", caption: "Built in 48h, AI-first" }],
    [72, { figure: "72h", caption: "Built in 72h, AI-first" }],
    [0, { figure: "0h", caption: "Built in 0h, AI-first" }],
  ])("%i h is shown as hours", (hours, expected) => {
    expect(formatBuildStat(hours)).toEqual(expected);
  });

  it.each([
    [73, { figure: "3d", caption: "Built in 3 days, AI-first" }],
    [120, { figure: "5d", caption: "Built in 5 days, AI-first" }],
    [200, { figure: "8d", caption: "Built in 8 days, AI-first" }],
  ])("%i h is shown as real days, never as a weekend", (hours, expected) => {
    const stat = formatBuildStat(hours);
    expect(stat).toEqual(expected);
    expect(stat?.caption).not.toMatch(/weekend/i);
  });

  it("returns null without hours, so ImpactStats shows only the static figures", () => {
    expect(formatBuildStat(null)).toBeNull();
  });

  it("keeps the figure within the 4 characters the CV schema allows", () => {
    for (const hours of [0, 9, 72, 73, 500, 9_000, 23_976, 23_999, 50_000]) {
      const stat = formatBuildStat(hours);
      if (stat) expect(stat.figure.length).toBeLessThanOrEqual(4);
    }
  });

  it("omits the stat beyond 999 days instead of overflowing the figure", () => {
    expect(formatBuildStat(23_976)).toEqual({
      figure: "999d",
      caption: "Built in 999 days, AI-first",
    });
    expect(formatBuildStat(24_012)).toBeNull();
  });
});

describe("hoursBetween", () => {
  it("rounds the distance between two unix timestamps to whole hours", () => {
    expect(hoursBetween(0, 48 * 3600)).toBe(48);
    expect(hoursBetween(0, 47.6 * 3600)).toBe(48);
    expect(hoursBetween(0, 47.4 * 3600)).toBe(47);
  });

  it("never goes negative", () => {
    expect(hoursBetween(1000, 0)).toBe(0);
  });
});
