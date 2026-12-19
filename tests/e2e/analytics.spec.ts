import type { Page } from "@playwright/test";
import { expect, type PostHogRequest, test } from "./fixtures";

/** Every event of a captured payload: `/e/` carries one object, `/batch/` an array. */
function eventsOf(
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

// posthog-js batches events and flushes every few seconds.
const FLUSH = { timeout: 15_000 };

/** PostHog loads on demand; interact only once it is up (its first event is the $pageview). */
async function openReady(page: Page, posthogRequests: PostHogRequest[], path = "/") {
  await page.goto(path);
  await expect
    .poll(() => eventsOf(posthogRequests).map((e) => e.event), FLUSH)
    .toContain("$pageview");
}

test.describe("cookieless, PII-free analytics (E05-US01)", () => {
  test("sends $pageview and stores nothing in the browser", async ({ page, posthogRequests }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Deep dive" })).toBeVisible();
    await expect.poll(() => eventsOf(posthogRequests).map((e) => e.event)).toContain("$pageview");

    expect(await page.evaluate(() => document.cookie)).toBe("");
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    expect(storage.local.filter((key) => /^ph[_c]|posthog/i.test(key))).toEqual([]);
    expect(storage.session.filter((key) => /^ph[_c]|posthog/i.test(key))).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
  });

  test("identifies nobody: no distinct profile, no persons, no autocapture", async ({
    page,
    posthogRequests,
  }) => {
    await openReady(page, posthogRequests);
    await expect.poll(() => eventsOf(posthogRequests).length).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Deep dive" }).click();
    await expect
      .poll(() => eventsOf(posthogRequests).map((e) => e.event), FLUSH)
      .toContain("view_mode_switched");

    const events = eventsOf(posthogRequests);
    expect(events.map((e) => e.event).filter((name) => name === "$autocapture")).toEqual([]);
    expect(events.map((e) => e.event)).not.toContain("$identify");
    expect(events.map((e) => e.event)).not.toContain("$create_alias");
    for (const event of events) {
      expect(event.properties.$process_person_profile).toBe(false);
    }
  });

  test("view_mode_switched carries exactly to_mode and emits once per change", async ({
    page,
    posthogRequests,
  }) => {
    await openReady(page, posthogRequests);
    await page.getByRole("button", { name: "Deep dive" }).click();
    await expect
      .poll(() => eventsOf(posthogRequests).map((e) => e.event), FLUSH)
      .toContain("view_mode_switched");

    const switched = eventsOf(posthogRequests).filter((e) => e.event === "view_mode_switched");
    expect(switched).toHaveLength(1);
    expect(switched[0]?.properties.to_mode).toBe("deep");
    expect(switched[0]?.properties).not.toHaveProperty("question");
  });

  test("a 404 also sends $pageview", async ({ page, posthogRequests }) => {
    await page.goto("/this-page-does-not-exist");
    await expect.poll(() => eventsOf(posthogRequests).map((e) => e.event)).toContain("$pageview");
  });

  test("no payload carries an email address or free text", async ({ page, posthogRequests }) => {
    await openReady(page, posthogRequests);
    await page.getByRole("button", { name: "Deep dive" }).click();
    await expect.poll(() => eventsOf(posthogRequests).length, FLUSH).toBeGreaterThan(1);

    // Numbers (timestamps, sizes) are legitimate; free text is what must never appear.
    // User agent and UUIDs are SDK-generated, not user text: they are excluded from the scan.
    const SDK_KEYS = /^\$(raw_user_agent|useragent|session_id|window_id|device_id|lib_version)$/;
    const strings = eventsOf(posthogRequests).flatMap((event) =>
      Object.entries(event.properties)
        .filter(([key, value]) => typeof value === "string" && !SDK_KEYS.test(key))
        .map(([, value]) => value as string)
        .filter((value) => !/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(value)),
    );
    expect(strings.filter((value) => /[\w.+-]+@[\w-]+\.[\w.]+/.test(value))).toEqual([]);
    expect(strings.filter((value) => /\+?\d(?:[\s.\-()]*\d){8,}/.test(value))).toEqual([]);
    expect(posthogRequests.map((request) => request.body).join("\n")).not.toMatch(
      /[\w.+-]+@[\w-]+\.[\w.]+/,
    );
  });

  test("analytics blocked by an ad blocker does not break the page or the console", async ({
    page,
    context,
  }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    await context.route(/posthog\.com/, (route) => route.abort("blockedbyclient"));
    await page.goto("/");
    await page.getByRole("button", { name: "Deep dive" }).click();
    await expect(page.getByRole("button", { name: "Deep dive" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(problems).toEqual([]);
  });
});
