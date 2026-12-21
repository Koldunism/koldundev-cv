import { describe, expect, it } from "vitest";
import { e2eModeEnabled } from "./e2e-guard";

describe("e2eModeEnabled", () => {
  it("is on only when E2E is exactly '1'", () => {
    expect(e2eModeEnabled({ E2E: "1" })).toBe(true);
    expect(e2eModeEnabled({ E2E: "true" })).toBe(false);
    expect(e2eModeEnabled({ E2E: "0" })).toBe(false);
    expect(e2eModeEnabled({ E2E: "" })).toBe(false);
    expect(e2eModeEnabled({})).toBe(false);
  });

  it("is never on in a Vercel production deployment, even if E2E leaks into its env", () => {
    expect(e2eModeEnabled({ E2E: "1", VERCEL_ENV: "production" })).toBe(false);
    expect(e2eModeEnabled({ E2E: "1", VERCEL_ENV: "preview" })).toBe(true);
  });
});
