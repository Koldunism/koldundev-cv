"use client";

import { useEffect } from "react";
import { initAnalytics } from "@/shared/analytics/client";
import { analyticsConfigFrom } from "@/shared/analytics/config";

/** Starts cookieless analytics once, on the client. Renders nothing. */
export function AnalyticsProvider() {
  useEffect(() => {
    // Literal `process.env.NEXT_PUBLIC_*` accesses: Next inlines them at build time.
    void initAnalytics(
      analyticsConfigFrom({
        key: process.env.NEXT_PUBLIC_POSTHOG_KEY,
        host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      }),
      { allowBots: process.env.NEXT_PUBLIC_ANALYTICS_ALLOW_BOTS === "1" },
    );
  }, []);
  return null;
}
