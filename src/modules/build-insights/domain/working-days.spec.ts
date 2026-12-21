import { describe, expect, it } from "vitest";
import { workingDays } from "./working-days";

const MADRID = "Europe/Madrid";
/** Unix seconds of a wall-clock time in Madrid, given its UTC offset in hours. */
const at = (iso: string) => Math.floor(Date.parse(iso) / 1000);

describe("workingDays", () => {
  it("groups commits by local day, numbers the days with commits and skips the empty ones", () => {
    const result = workingDays(
      [
        at("2026-12-19T11:08:00+01:00"),
        at("2026-12-19T15:00:00+01:00"),
        at("2026-12-19T23:56:00+01:00"),
        at("2026-12-21T13:47:00+01:00"),
        at("2026-12-21T19:54:00+01:00"),
      ],
      MADRID,
    );
    expect(result.days).toEqual([
      { n: 1, date: "2026-12-19", hours: 13, commits: 3 },
      { n: 2, date: "2026-12-21", hours: 6, commits: 2 },
    ]);
    expect(result.totalCommits).toBe(5);
  });

  it("rounds the exact total, not the sum of rounded days", () => {
    // 12.8 h + 6.1 h = 18.9 h → 19 h; the rounded days (13 + 6) agree here, 0.4 + 0.4 below would not.
    const result = workingDays(
      [
        at("2026-12-19T10:00:00+01:00"),
        at("2026-12-19T10:24:00+01:00"),
        at("2026-12-20T10:00:00+01:00"),
        at("2026-12-20T10:24:00+01:00"),
        at("2026-12-21T10:00:00+01:00"),
        at("2026-12-21T10:24:00+01:00"),
      ],
      MADRID,
    );
    expect(result.days.map((day) => day.hours)).toEqual([0, 0, 0]);
    expect(result.totalHours).toBe(1);
  });

  it("splits at local midnight, not at UTC midnight", () => {
    // 23:30 and 00:30 in Madrid are 22:30 and 23:30 UTC: one UTC day, two local days.
    const result = workingDays(
      [at("2026-12-19T23:30:00+01:00"), at("2026-12-20T00:30:00+01:00")],
      MADRID,
    );
    expect(result.days.map((day) => day.date)).toEqual(["2026-12-19", "2026-12-20"]);
  });

  it("uses the summer offset across a daylight-saving change", () => {
    // 00:30 CEST on 30 March is 22:30 UTC on 29 March.
    const result = workingDays([at("2026-03-30T00:30:00+02:00")], MADRID);
    expect(result.days[0]?.date).toBe("2026-03-30");
  });

  it("counts a day with a single commit as 0 hours", () => {
    expect(workingDays([at("2026-12-19T12:00:00+01:00")], MADRID).days).toEqual([
      { n: 1, date: "2026-12-19", hours: 0, commits: 1 },
    ]);
  });

  it("accepts commits in any order", () => {
    const result = workingDays(
      [
        at("2026-12-21T19:00:00+01:00"),
        at("2026-12-19T10:00:00+01:00"),
        at("2026-12-21T13:00:00+01:00"),
      ],
      MADRID,
    );
    expect(result.days.map((day) => [day.n, day.date, day.hours])).toEqual([
      [1, "2026-12-19", 0],
      [2, "2026-12-21", 6],
    ]);
  });

  it("returns no days for no commits", () => {
    expect(workingDays([], MADRID)).toEqual({ days: [], totalHours: 0, totalCommits: 0 });
  });
});
