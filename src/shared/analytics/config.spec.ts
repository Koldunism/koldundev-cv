import { describe, expect, it } from "vitest";
import { analyticsConfigFrom, POSTHOG_OPTIONS } from "./config";

const KEY = "phc_test_key_0000000000";
const HOST = "https://eu.i.posthog.com";

describe("analyticsConfigFrom", () => {
  it("accepts a PostHog project key with the EU host", () => {
    expect(analyticsConfigFrom({ key: KEY, host: HOST })).toEqual({ key: KEY, host: HOST });
  });

  it.each([
    ["no key", { key: undefined, host: HOST }],
    ["no host", { key: KEY, host: undefined }],
    ["both missing (local dev, preview)", { key: undefined, host: undefined }],
    ["empty strings", { key: "", host: "" }],
    ["US host", { key: KEY, host: "https://us.i.posthog.com" }],
    [
      "a host that only starts like the EU one",
      { key: KEY, host: "https://eu.i.posthog.com.evil.test" },
    ],
    ["plain http", { key: KEY, host: "http://eu.i.posthog.com" }],
    ["a personal API key instead of a project key", { key: "phx_test_key_0000000000", host: HOST }],
  ])("is off for %s", (_label, env) => {
    expect(analyticsConfigFrom(env)).toBeNull();
  });
});

describe("POSTHOG_OPTIONS (privacy contract, ADR-006)", () => {
  it("is cookieless, profile-less and captures nothing on its own", () => {
    expect(POSTHOG_OPTIONS).toMatchObject({
      cookieless_mode: "always",
      person_profiles: "never",
      autocapture: false,
      capture_pageleave: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
    });
  });
});
