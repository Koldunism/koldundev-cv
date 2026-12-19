import { capture } from "./client";
import type { EventMap, EventName } from "./events";

/**
 * Single entry point for analytics, typed per event: TypeScript rejects any property that is not
 * declared in `events.ts`, so no free text can reach PostHog by accident. A no-op until the
 * client is initialized (no configuration, ad blocker).
 */
export function track<N extends EventName>(name: N, props: EventMap[N]): void {
  capture(name, props);
}
