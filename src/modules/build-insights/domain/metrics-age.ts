/** Metrics older than this are shown with "⚠ Last updated {date}" (E02-US02 edge 3). */
const STALE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

export function isStale(generatedAt: string, now: Date): boolean {
  return now.getTime() - Date.parse(generatedAt) > STALE_AFTER_MS;
}
