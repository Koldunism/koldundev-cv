import { describe, expect, expectTypeOf, it } from "vitest";
import type { AnalyticsEvent, EventMap } from "./events";
import { track } from "./track";

describe("analytics contract", () => {
  it("has exactly the 7 events of ADR-006", () => {
    const names: AnalyticsEvent["name"][] = [
      "view_mode_switched",
      "chat_started",
      "chat_answer_received",
      "chat_rate_limited",
      "job_fit_completed",
      "build_artifact_opened",
      "contact_clicked",
    ];
    expectTypeOf<AnalyticsEvent["name"]>().toEqualTypeOf<(typeof names)[number]>();
    expect(new Set(names).size).toBe(7);
  });

  it("types the props of each event by its name", () => {
    expectTypeOf(track<"view_mode_switched">)
      .parameter(1)
      .toEqualTypeOf<EventMap["view_mode_switched"]>();
    expectTypeOf<EventMap["view_mode_switched"]["to_mode"]>().toEqualTypeOf<"summary" | "deep">();
    expectTypeOf<EventMap["contact_clicked"]["channel"]>().toEqualTypeOf<"email" | "linkedin">();
  });

  it("does not throw while PostHog is not connected", () => {
    expect(() => track("view_mode_switched", { to_mode: "deep" })).not.toThrow();
  });
});
