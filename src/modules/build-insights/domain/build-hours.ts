import type { WorkingDays } from "./working-days";

/** The CV schema allows a 4-character figure at most: "999h". */
const MAX_HOURS_SHOWN = 999;

/**
 * The "built in" ImpactStat (A-02, redefined by the owner on 2026-12-21): the working hours of
 * the days with commits, up to the `v1` tag. Always a real figure; without history, or beyond
 * what fits, the stat is omitted instead of invented.
 */
export function formatBuildStat(
  history: WorkingDays | null,
): { figure: string; caption: string } | null {
  if (history === null || history.days.length === 0) return null;
  const { totalHours: hours } = history;
  if (hours > MAX_HOURS_SHOWN) return null;
  const count = history.days.length;
  const days = `${count} working ${count === 1 ? "day" : "days"}`;
  return { figure: `${hours}h`, caption: `Built in ${hours}h over ${days}, AI-first` };
}
