const SECONDS_PER_HOUR = 3600;
const MAX_HOURS_SHOWN_AS_HOURS = 72;
/** The CV schema allows a 4-character figure at most: "999d". */
const MAX_DAYS_SHOWN = 999;

/** Whole hours between two unix timestamps (seconds), never negative. */
export function hoursBetween(startSeconds: number, endSeconds: number): number {
  return Math.max(0, Math.round((endSeconds - startSeconds) / SECONDS_PER_HOUR));
}

/**
 * The "built in" ImpactStat (A-02). Always a real figure: up to 72 h in hours, beyond that in
 * whole days (up to 999). `null` hours, or more days than fit, means the stat is omitted
 * instead of invented.
 */
export function formatBuildStat(hours: number | null): { figure: string; caption: string } | null {
  if (hours === null) return null;
  if (hours <= MAX_HOURS_SHOWN_AS_HOURS) {
    return { figure: `${hours}h`, caption: `Built in ${hours}h, AI-first` };
  }
  const days = Math.round(hours / 24);
  if (days > MAX_DAYS_SHOWN) return null;
  return { figure: `${days}d`, caption: `Built in ${days} days, AI-first` };
}
