/** The LLM features that consume the visitor limit and the shared daily budget. */
export type Feature = "ask" | "job_fit";

/** ADR-005: fixed windows aligned to the UTC clock. */
export const LIMITS: Record<Feature, { max: number; windowSec: number }> = {
  ask: { max: 10, windowSec: 600 },
  job_fit: { max: 3, windowSec: 3600 },
};

export const DEFAULT_DAILY_CAP = 300;

export function windowStart(now: Date, windowSec: number): Date {
  const windowMs = windowSec * 1000;
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

/** Seconds until the current window closes; at least 1 so a client never retries into it. */
export function retryAfterSec(now: Date, windowSec: number): number {
  const end = windowStart(now, windowSec).getTime() + windowSec * 1000;
  return Math.max(1, Math.ceil((end - now.getTime()) / 1000));
}

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Counter of LLM calls for the whole site, shared by Ask and Job Fit. */
export function globalKey(now: Date): string {
  return `global:${utcDay(now)}`;
}

export function endOfUtcDay(now: Date): Date {
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(start + 86_400_000);
}

/** `DAILY_LLM_CALL_CAP`: a positive integer, 300 when unset. Anything else is a config error. */
export function dailyCap(env: Record<string, string | undefined>): number {
  const raw = env.DAILY_LLM_CALL_CAP;
  if (raw === undefined || raw === "") return DEFAULT_DAILY_CAP;
  if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
    throw new Error("DAILY_LLM_CALL_CAP must be a positive integer");
  }
  return Number(raw);
}
