import { type AnalyticsConfig, POSTHOG_OPTIONS } from "./config";

type Sink = { capture: (name: string, props: Record<string, unknown>) => void };

let sink: Sink | null = null;
let started = false;

/** PostHog is loaded on demand: without configuration its code is never even downloaded. */
export async function initAnalytics(
  config: AnalyticsConfig | null,
  // Bots (crawlers, Lighthouse, headless Chrome) are filtered out by default; only E2E lets them in.
  options: { allowBots?: boolean } = {},
): Promise<void> {
  if (!config || started) return;
  started = true;
  try {
    const { default: posthog } = await import("posthog-js");
    posthog.init(config.key, {
      ...POSTHOG_OPTIONS,
      api_host: config.host,
      ...(options.allowBots ? { opt_out_useragent_filter: true } : {}),
    });
    sink = posthog;
  } catch {
    // Blocked or failed to load: events are lost in silence, the UI never notices.
    sink = null;
  }
}

export function capture(name: string, props: Record<string, unknown>): void {
  try {
    sink?.capture(name, props);
  } catch {
    // Same contract: analytics must never break the page.
  }
}

/** Test seam. */
export function resetAnalyticsForTests(next: Sink | null = null): void {
  sink = next;
  started = false;
}
