import { describe, expect, it } from "vitest";
import {
  DEFAULT_DAILY_CAP,
  dailyCap,
  endOfUtcDay,
  globalKey,
  LIMITS,
  retryAfterSec,
  windowStart,
} from "./policy";

const at = (iso: string) => new Date(iso);

describe("rate-limit policy", () => {
  it("allows 10 questions per 10 minutes for Ask and 3 per hour for Job Fit", () => {
    expect(LIMITS.ask).toEqual({ max: 10, windowSec: 600 });
    expect(LIMITS.job_fit).toEqual({ max: 3, windowSec: 3600 });
  });

  it("aligns fixed windows to the UTC clock", () => {
    expect(windowStart(at("2026-12-21T10:07:30Z"), 600).toISOString()).toBe(
      "2026-12-21T10:00:00.000Z",
    );
    expect(windowStart(at("2026-12-21T10:10:00Z"), 600).toISOString()).toBe(
      "2026-12-21T10:10:00.000Z",
    );
  });

  it("counts the seconds left in the window (150 at 10:07:30), never less than 1", () => {
    expect(retryAfterSec(at("2026-12-21T10:07:30Z"), 600)).toBe(150);
    expect(retryAfterSec(at("2026-12-21T10:09:59.900Z"), 600)).toBe(1);
  });

  it("keys the global budget by UTC day and expires it at the end of that day", () => {
    expect(globalKey(at("2026-12-21T23:59:59Z"))).toBe("global:2026-12-21");
    expect(globalKey(at("2026-12-22T00:00:00Z"))).toBe("global:2026-12-22");
    expect(endOfUtcDay(at("2026-12-21T10:00:00Z")).toISOString()).toBe("2026-12-22T00:00:00.000Z");
  });

  it("reads DAILY_LLM_CALL_CAP as a positive integer, 300 by default", () => {
    expect(dailyCap({})).toBe(DEFAULT_DAILY_CAP);
    expect(DEFAULT_DAILY_CAP).toBe(300);
    expect(dailyCap({ DAILY_LLM_CALL_CAP: "50" })).toBe(50);
    for (const bad of ["abc", "0", "-5", "1.5", "300abc"]) {
      expect(() => dailyCap({ DAILY_LLM_CALL_CAP: bad })).toThrow(/DAILY_LLM_CALL_CAP/);
    }
  });
});
