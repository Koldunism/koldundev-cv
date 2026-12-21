import { describe, expect, it } from "vitest";
import { formatCountdown } from "./ask-events";

describe("formatCountdown", () => {
  it("formats the time left as mm:ss, rounding partial seconds up", () => {
    expect(formatCountdown(462_000)).toBe("07:42");
    expect(formatCountdown(65_000)).toBe("01:05");
    expect(formatCountdown(500)).toBe("00:01");
  });

  it("never goes below zero", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-3000)).toBe("00:00");
  });
});
