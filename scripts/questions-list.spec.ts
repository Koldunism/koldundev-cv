import { describe, expect, it } from "vitest";
import { formatRow, parseDays } from "./questions-list";

describe("parseDays", () => {
  it("defaults to 7 and accepts 1 to 90", () => {
    expect(parseDays([])).toBe(7);
    expect(parseDays(["--days", "1"])).toBe(1);
    expect(parseDays(["--days", "90"])).toBe(90);
  });

  it("rejects anything else with a message", () => {
    for (const bad of ["abc", "0", "91", "1.5", ""]) {
      expect(() => parseDays(["--days", bad])).toThrow(
        "--days must be an integer between 1 and 90",
      );
    }
  });
});

describe("formatRow", () => {
  it("prints the UTC date, the status and the question on one line", () => {
    expect(
      formatRow({
        createdAt: new Date("2026-12-21T10:07:30Z"),
        refused: true,
        question: "What is his\nsalary?",
      }),
    ).toBe("2026-12-21 10:07 UTC  refused   What is his salary?");
    expect(
      formatRow({ createdAt: new Date("2026-12-21T10:07:30Z"), refused: false, question: "Q" }),
    ).toBe("2026-12-21 10:07 UTC  answered  Q");
  });
});
