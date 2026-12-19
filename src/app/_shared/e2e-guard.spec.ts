import { describe, expect, it } from "vitest";
import { e2eRoutesEnabled } from "./e2e-guard";

describe("e2eRoutesEnabled", () => {
  it("is on only when E2E is exactly '1'", () => {
    expect(e2eRoutesEnabled({ E2E: "1" })).toBe(true);
    expect(e2eRoutesEnabled({ E2E: "true" })).toBe(false);
    expect(e2eRoutesEnabled({ E2E: "0" })).toBe(false);
    expect(e2eRoutesEnabled({ E2E: "" })).toBe(false);
    expect(e2eRoutesEnabled({})).toBe(false);
  });
});
