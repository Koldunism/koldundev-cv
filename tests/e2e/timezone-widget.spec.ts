import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Tuesday 2026-01-13 14:00 UTC: 15:00 in Barcelona (UTC+1), 09:00 in New York.
const NOW = new Date("2026-01-13T14:00:00Z");

const widget = (page: Page) => page.getByTestId("timezone-widget");

async function openAt(page: Page, time: Date) {
  await page.clock.install({ time });
  await page.goto("/");
}

test.describe("timezone widget: visitor in New York", () => {
  test.use({ timezoneId: "America/New_York" });

  test("shows both clocks and the overlap, with no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(String(error)));

    await openAt(page, NOW);

    await expect(widget(page)).toHaveText(
      "Barcelona 15:00 (UTC+1) · Your time 09:00 · ~3h of overlapping work hours",
    );
    expect(errors, "no hydration mismatch").toEqual([]);
  });

  test("advancing the clock by 60 s updates the time", async ({ page }) => {
    await openAt(page, NOW);
    await expect(widget(page)).toContainText("Barcelona 15:00");

    await page.clock.runFor(60_000);

    await expect(widget(page)).toContainText("Barcelona 15:01 (UTC+1) · Your time 09:01");
  });

  test("uses the summer offset in July", async ({ page }) => {
    await openAt(page, new Date("2026-07-14T13:00:00Z"));

    await expect(widget(page)).toHaveText(
      "Barcelona 15:00 (UTC+2) · Your time 09:00 · ~3h of overlapping work hours",
    );
  });
});

test.describe("timezone widget: visitor in Madrid", () => {
  test.use({ timezoneId: "Europe/Madrid" });

  test("says it is the same timezone", async ({ page }) => {
    await openAt(page, NOW);

    await expect(widget(page)).toHaveText("Barcelona 15:00 (UTC+1) · Same timezone");
  });
});

test.describe("timezone widget: visitor in Los Angeles", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("without overlap it says so", async ({ page }) => {
    await openAt(page, new Date("2026-01-13T17:00:00Z"));

    await expect(widget(page)).toHaveText(
      "Barcelona 18:00 (UTC+1) · Your time 09:00 · No overlapping work hours (async-friendly)",
    );
  });

  test("the box has the same height before and after the text appears (no layout shift)", async ({
    page,
  }) => {
    await openAt(page, new Date("2026-01-13T17:00:00Z")); // the longest text

    await expect(widget(page)).toContainText("async-friendly");
    const heights = await widget(page).evaluate((element) => {
      const withText = element.getBoundingClientRect().height;
      const clone = element.cloneNode(true) as HTMLElement;
      clone.textContent = "Barcelona"; // what the server rendered
      element.after(clone);
      const serverRender = clone.getBoundingClientRect().height;
      clone.remove();
      return { withText, serverRender };
    });
    expect(heights.withText).toBe(heights.serverRender);
  });
});

test.describe("timezone widget: JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  test("the static HTML has the city only: no clock, no offset frozen at build time", async ({
    page,
  }) => {
    await page.goto("/");

    const text = (await widget(page).textContent()) ?? "";
    expect(text.trim()).toBe("Barcelona");
    expect(text).not.toMatch(/\d{2}:\d{2}|UTC/);
  });
});
