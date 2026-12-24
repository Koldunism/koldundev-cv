import { describe, expect, it } from "vitest";
import { isStale } from "./metrics-age";

const GENERATED = "2026-12-21T18:57:53.735Z";
const DAY = 24 * 60 * 60 * 1000;
const later = (ms: number) => new Date(Date.parse(GENERATED) + ms);

describe("isStale", () => {
  it("is stale only after 30 full days", () => {
    expect(isStale(GENERATED, later(0))).toBe(false);
    expect(isStale(GENERATED, later(30 * DAY))).toBe(false);
    expect(isStale(GENERATED, later(30 * DAY + 1))).toBe(true);
  });

  it("is not stale when the visitor's clock is behind", () => {
    expect(isStale(GENERATED, later(-DAY))).toBe(false);
  });
});
