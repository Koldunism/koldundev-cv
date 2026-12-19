import { describe, expect, it } from "vitest";
import { POSTHOG_OPTIONS } from "@/shared/analytics/config";
import { PRIVACY_FOOTER_TEXT, QUESTION_RETENTION_DAYS, USES_COOKIES } from "./privacy-policy";

describe("privacy policy constants", () => {
  it("builds the exact footer sentence of E05-US02", () => {
    expect(`${PRIVACY_FOOTER_TEXT} → Privacy notice`).toBe(
      "Privacy: no cookies. Anonymous usage analytics. Questions asked to 'Ask this document' are kept up to 90 days; job descriptions are never stored. → Privacy notice",
    );
  });

  it("keeps questions for 90 days", () => {
    expect(QUESTION_RETENTION_DAYS).toBe(90);
  });

  it("agrees with the real analytics configuration: no cookies means cookieless, no profiles", () => {
    expect(USES_COOKIES).toBe(false);
    expect(POSTHOG_OPTIONS.cookieless_mode).toBe("always");
    expect(POSTHOG_OPTIONS.person_profiles).toBe("never");
  });
});
