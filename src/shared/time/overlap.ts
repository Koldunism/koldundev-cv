/** Working day, on the local clock of each side. */
export const WORK_START = 9;
export const WORK_END = 18;

const HOUR_MS = 3_600_000;

export type Owner = { tz: string; city: string };

type Parts = { year: number; month: number; day: number; hour: number; minute: number };

function partsIn(instant: Date, timeZone: string): Parts {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(instant);
  const read = (type: string) => Number(formatted.find((part) => part.type === type)?.value);
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
  };
}

/** Offset of `timeZone` from UTC at `instant`, in ms (minute precision). */
function offsetMs(instant: Date, timeZone: string): number {
  const p = partsIn(instant, timeZone);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return wall - Math.floor(instant.getTime() / 60_000) * 60_000;
}

/** The instant at which the wall clock of `timeZone` reads `year-month-day hour:00`. */
function wallToInstant(timeZone: string, year: number, month: number, day: number, hour: number) {
  const naive = Date.UTC(year, month - 1, day, hour);
  let guess = naive - offsetMs(new Date(naive), timeZone);
  guess = naive - offsetMs(new Date(guess), timeZone); // second pass settles DST edges
  return guess;
}

function offsetLabel(instant: Date, timeZone: string): string {
  const minutes = Math.round(offsetMs(instant, timeZone) / 60_000);
  if (minutes === 0) return "UTC";
  const sign = minutes > 0 ? "+" : "-";
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
}

function clock(instant: Date, timeZone: string): string {
  const { hour, minute } = partsIn(instant, timeZone);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Owner's wall clock and its current UTC offset, from the IANA zone (DST-aware). */
export function ownerClock(now: Date, ownerTz: string): { time: string; utcOffsetLabel: string } {
  return { time: clock(now, ownerTz), utcOffsetLabel: offsetLabel(now, ownerTz) };
}

/**
 * Whole hours (0–9, rounded down) in which the visitor's working day, on the date of `now` in
 * the visitor's zone, overlaps the owner's working day. Throws `RangeError` for an invalid zone.
 */
export function overlapHours(now: Date, visitorTz: string, ownerTz: string): number {
  const today = partsIn(now, visitorTz);
  const visitorStart = wallToInstant(visitorTz, today.year, today.month, today.day, WORK_START);
  const visitorEnd = wallToInstant(visitorTz, today.year, today.month, today.day, WORK_END);

  // The owner's working day that can meet it starts on one of three consecutive owner dates.
  const anchor = partsIn(new Date(visitorStart), ownerTz);
  let overlapMs = 0;
  for (const shift of [-1, 0, 1]) {
    const day = new Date(Date.UTC(anchor.year, anchor.month - 1, anchor.day + shift));
    const [y, m, d] = [day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()];
    const ownerStart = wallToInstant(ownerTz, y, m, d, WORK_START);
    const ownerEnd = wallToInstant(ownerTz, y, m, d, WORK_END);
    overlapMs += Math.max(0, Math.min(visitorEnd, ownerEnd) - Math.max(visitorStart, ownerStart));
  }
  return Math.min(9, Math.floor(overlapMs / HOUR_MS));
}

/** Text of the availability widget. `visitorTz` null or invalid → owner clock only. */
export function describeAvailability(now: Date, visitorTz: string | null, owner: Owner): string {
  const { time, utcOffsetLabel } = ownerClock(now, owner.tz);
  const base = `${owner.city} ${time} (${utcOffsetLabel})`;
  if (!visitorTz) return base;

  try {
    if (visitorTz === owner.tz) return `${base} · Same timezone`;
    const yours = clock(now, visitorTz);
    const hours = overlapHours(now, visitorTz, owner.tz);
    const overlap =
      hours === 0
        ? "No overlapping work hours (async-friendly)"
        : `~${hours}h of overlapping work hours`;
    return `${base} · Your time ${yours} · ${overlap}`;
  } catch (error) {
    if (error instanceof RangeError) return base;
    throw error;
  }
}
