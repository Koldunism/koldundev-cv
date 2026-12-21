import { test as base, expect } from "@playwright/test";

/** Hosts of the PostHog EU cloud (ingestion and static assets). */
export const POSTHOG_URL = /^https:\/\/eu(-assets)?\.i\.posthog\.com\//;

export type PostHogRequest = { url: string; method: string; body: string };

/**
 * Every spec runs against a build with PostHog configured, so the third-party host is always
 * intercepted (never the real service, never our own backend): requests are answered with an
 * empty 200 and recorded for the privacy assertions.
 */
export const test = base.extend<{ posthogRequests: PostHogRequest[] }>({
  posthogRequests: async ({ context }, use) => {
    const requests: PostHogRequest[] = [];
    await context.route(POSTHOG_URL, async (route) => {
      const request = route.request();
      requests.push({
        url: request.url(),
        method: request.method(),
        body: request.postData() ?? "",
      });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: "{}",
      });
    });
    await use(requests);
  },
  // Auto-fixture so that every test intercepts, whether or not it reads the recorded requests.
  page: async ({ page, posthogRequests: _recorded }, use) => {
    await use(page);
  },
});

/** Every event of a captured payload: `/e/` carries one object, `/batch/` an array. */
export function eventsOf(
  requests: PostHogRequest[],
): { event: string; properties: Record<string, unknown> }[] {
  return requests
    .filter((request) => request.method === "POST" && request.body)
    .flatMap((request) => {
      const parsed: unknown = JSON.parse(request.body);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      return list.flatMap((item) => (Array.isArray(item?.batch) ? item.batch : [item]));
    });
}

export { expect };
