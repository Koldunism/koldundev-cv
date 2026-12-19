"use client";

import { useEffect, useState } from "react";
import { describeAvailability } from "@/shared/time/overlap";

const REFRESH_MS = 60_000;

function visitorTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * Owner's local time and the working hours it shares with the visitor. The server renders only
 * the city: a clock or an offset frozen at build time would be wrong. The visitor's zone is read
 * in the browser and never leaves it (no storage, no telemetry). The box reserves two lines
 * below `xl`, where the longest text wraps, so the text appearing moves nothing.
 */
export function TimezoneWidget({ city, timezone }: { city: string; timezone: string }) {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    const owner = { tz: timezone, city };
    const update = () => setText(describeAvailability(new Date(), visitorTimeZone(), owner));
    update();
    const timer = window.setInterval(update, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [city, timezone]);

  return (
    <p
      data-testid="timezone-widget"
      data-print="hide"
      className="min-h-[2lh] font-mono text-meta text-text-muted xl:min-h-[1lh]"
    >
      {text ?? city}
    </p>
  );
}
