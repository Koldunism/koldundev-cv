import { describe, expect, it } from "vitest";
import { formatMonth, formatPeriod } from "./format-period";

describe("formatMonth", () => {
  it.each([
    ["2024-01", "Jan 2024"],
    ["2020-03", "Mar 2020"],
    ["2023-12", "Dec 2023"],
  ])("%s → %s", (input, expected) => {
    expect(formatMonth(input)).toBe(expected);
  });
});

describe("formatPeriod", () => {
  it("renders a closed range", () => {
    expect(formatPeriod("2020-03", "2023-12")).toBe("Mar 2020 – Dec 2023");
  });

  it("renders an ongoing item as Present", () => {
    expect(formatPeriod("2024-03", null)).toBe("Mar 2024 – Present");
  });

  it("collapses a one-month range into a single month", () => {
    expect(formatPeriod("2024-03", "2024-03")).toBe("Mar 2024");
  });
});
