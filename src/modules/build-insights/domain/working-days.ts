const SECONDS_PER_HOUR = 3600;

export type WorkingDay = { n: number; date: string; hours: number; commits: number };

/** Days with commits, numbered from 1, each in whole hours; the total is their sum. */
export type WorkingDays = { days: WorkingDay[]; totalHours: number; totalCommits: number };

/** `YYYY-MM-DD` of a unix time (seconds) in the given time zone. */
export function localDateOf(timeZone: string): (time: number) => string {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (time) => format.format(new Date(time * 1000));
}

/**
 * Groups commit times (unix seconds) by local calendar day. A day lasts from its first to its
 * last commit, so a day without commits does not exist and a day with one commit is 0 h. Days
 * are numbered ("Day 1", "Day 2"), never named after weekdays (owner decision, 2026-12-21).
 */
export function workingDays(commitTimes: readonly number[], timeZone: string): WorkingDays {
  const localDate = localDateOf(timeZone);
  const byDate = new Map<string, number[]>();
  for (const time of commitTimes) {
    const date = localDate(time);
    const times = byDate.get(date) ?? [];
    times.push(time);
    byDate.set(date, times);
  }

  const days = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, times], index) => ({
      n: index + 1,
      date,
      hours: Math.round((Math.max(...times) - Math.min(...times)) / SECONDS_PER_HOUR),
      commits: times.length,
    }));

  return {
    days,
    // The sum of the whole hours shown per day, so the page adds up (owner, 2026-12-21).
    totalHours: days.reduce((sum, day) => sum + day.hours, 0),
    totalCommits: commitTimes.length,
  };
}
