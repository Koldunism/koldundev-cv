import { z } from "zod";

/**
 * Public ingestion identifiers (ADR-006). Anything that is not a PostHog EU project key plus the
 * EU host is treated as "not configured": analytics stays off instead of guessing.
 */
const AnalyticsEnvSchema = z.object({
  key: z.string().regex(/^phc_[A-Za-z0-9_]{10,}$/),
  host: z.literal("https://eu.i.posthog.com"),
});

export type AnalyticsConfig = z.infer<typeof AnalyticsEnvSchema>;

export function analyticsConfigFrom(env: {
  key: string | undefined;
  host: string | undefined;
}): AnalyticsConfig | null {
  const parsed = AnalyticsEnvSchema.safeParse(env);
  return parsed.success ? parsed.data : null;
}

/**
 * No cookies, no storage, no person profiles, nothing captured but what `track()` sends:
 * - `cookieless_mode: "always"`: no cookie and no `ph_*` key in local/sessionStorage.
 * - `person_profiles: "never"`: events are anonymous, `identify()` is never used.
 * - autocapture, session recording, surveys, feature flags and page-leave events off.
 */
export const POSTHOG_OPTIONS = {
  cookieless_mode: "always",
  person_profiles: "never",
  autocapture: false,
  capture_pageleave: false,
  disable_session_recording: true,
  disable_surveys: true,
  advanced_disable_flags: true,
  save_campaign_params: false,
  save_referrer: false,
  respect_dnt: true,
  // Plain JSON bodies: what leaves the browser can be read, and asserted on, as it is.
  disable_compression: true,
} as const;
