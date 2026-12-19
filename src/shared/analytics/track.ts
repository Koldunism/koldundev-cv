import type { EventMap, EventName } from "./events";

/**
 * Single entry point for analytics, typed per event. A no-op until E05-US01 connects PostHog
 * (cookieless, EU region, ADR-006); callers already use the final signature.
 */
export function track<N extends EventName>(_name: N, _props: EventMap[N]): void {}
