import { expect, test } from "@playwright/test";

/** The deep panel is `display: none` until the toggle shows it; reveal it to measure it. */
async function revealDeepPanel(page: import("@playwright/test").Page) {
  await page.evaluate(() =>
    document.querySelector('[data-view-panel="deep"]')?.removeAttribute("data-inactive"),
  );
}

const deepPanel = (page: import("@playwright/test").Page) =>
  page.locator('[data-view-panel="deep"]');
const summaryPanel = (page: import("@playwright/test").Page) =>
  page.locator('[data-view-panel="summary"]');

test.describe("deep view: static HTML (US-03 T01)", () => {
  test("static: the HTML carries every anchor target and the § sections", async ({ request }) => {
    const html = await (await request.get("/")).text();
    for (const id of ["exp-ubix", "exp-santander", "s1", "s2", "s3", "s4"]) {
      expect(html, `id="${id}" is in the static HTML`).toContain(`id="${id}"`);
    }
  });

  test("static: sections are numbered §1..§4 and keep a clean heading order", async ({ page }) => {
    await page.goto("/");
    await revealDeepPanel(page);

    const labels = await deepPanel(page)
      .getByText(/^§\d — /)
      .allTextContents();
    expect(labels.map((text) => text.replace(/\s+/g, " ").trim())).toEqual([
      "§1 — Experience",
      "§2 — Education",
      "§3 — Skills",
      "§4 — Languages",
    ]);

    const levels = await page
      .locator('[data-view-panel="deep"]')
      .locator("h2, h3, h4")
      .evaluateAll((headings) => headings.map((h) => Number(h.tagName[1])));
    let previous = 1; // the page's h1
    for (const level of levels) {
      expect(level - previous, "no skipped heading level").toBeLessThanOrEqual(1);
      previous = level;
    }
    expect(levels).toContain(3);
  });

  test("static: no certifications heading when the list is empty", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Certifications", includeHidden: true }),
    ).toHaveCount(0);
    await expect(page.locator("#s5")).toHaveCount(0);
  });

  test("static: an education that was not completed says so", async ({ page }) => {
    await page.goto("/");
    await revealDeepPanel(page);
    await expect(page.locator('[data-view-panel="deep"]').getByText("Not completed")).toBeVisible();
  });

  test("static: 375px has no element wider than its box in the deep view", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile viewport only");
    await page.goto("/");
    await revealDeepPanel(page);

    const offenders = await page.evaluate(() =>
      [...document.querySelectorAll('[data-view-panel="deep"], [data-view-panel="deep"] *')]
        .filter(
          (el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline",
        )
        .map((el) => `${el.tagName}.${el.className}`.slice(0, 80)),
    );
    expect(offenders).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
      false,
    );
  });
});

test.describe("deep view: date column", () => {
  for (const width of [768, 1024, 1280]) {
    test(`every period fits on one line at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await revealDeepPanel(page);

      const lines = await deepPanel(page)
        .getByText(/^[A-Z][a-z]{2} \d{4}( – (Present|[A-Z][a-z]{2} \d{4}))?$/)
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
          }),
        );
      expect(lines.length, "periods found").toBeGreaterThan(0);
      expect(lines.every((count) => count === 1)).toBe(true);
    });
  }
});

test.describe("view toggle (US-03 T02)", () => {
  test("clicking Deep dive switches in place: URL, aria-pressed, no navigation, no new history entry", async ({
    page,
  }) => {
    await page.goto("/");
    const deepButton = page.getByRole("button", { name: "Deep dive" });
    await expect(page.getByRole("button", { name: "30-second view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const before = await page.evaluate(() => ({
      origin: performance.timeOrigin,
      history: window.history.length,
    }));
    await deepButton.click();

    await expect(deepButton).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/\/\?view=deep$/);
    await expect(deepPanel(page)).toBeVisible();
    await expect(summaryPanel(page)).toBeHidden();

    const after = await page.evaluate(() => ({
      origin: performance.timeOrigin,
      history: window.history.length,
    }));
    expect(after.origin).toBe(before.origin); // same document: no reload
    expect(after.history).toBe(before.history); // replaceState, not pushState
  });

  test("going back to the 30-second view restores the bare URL", async ({ page }) => {
    await page.goto("/?view=deep");
    await expect(deepPanel(page)).toBeVisible();
    await page.getByRole("button", { name: "30-second view" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(summaryPanel(page)).toBeVisible();
    await expect(deepPanel(page)).toBeHidden();
  });

  test("/?view=deep#exp-santander shows the deep view, scrolls to the section and highlights it for 2 s", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(String(error)));

    // Record when the highlight class is added and removed, to measure its real duration.
    await page.addInitScript(() => {
      const marks: { added?: number; removed?: number } = {};
      (window as unknown as { __highlight: typeof marks }).__highlight = marks;
      new MutationObserver(() => {
        const has = document.getElementById("exp-santander")?.classList.contains("bg-bg-subtle");
        if (has && marks.added === undefined) marks.added = performance.now();
        if (!has && marks.added !== undefined && marks.removed === undefined) {
          marks.removed = performance.now();
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
    });
    await page.goto("/?view=deep#exp-santander");
    const section = page.locator("#exp-santander");

    await expect(deepPanel(page)).toBeVisible();
    await expect(section).toHaveClass(/bg-bg-subtle/);
    await expect(section).toBeInViewport(); // not hidden behind anything
    await expect(section).not.toHaveClass(/bg-bg-subtle/, { timeout: 5000 });
    const { added, removed } = await page.evaluate(
      () => (window as unknown as { __highlight: { added: number; removed: number } }).__highlight,
    );
    expect(removed - added, "highlight lasts about 2 s").toBeGreaterThanOrEqual(1900);
    expect(removed - added, "highlight lasts about 2 s").toBeLessThanOrEqual(3000);
    expect(errors, "no console errors or hydration mismatches").toEqual([]);
  });

  test("/?view=deep#exp-no-existe shows the deep view from the top, with no highlight", async ({
    page,
  }) => {
    await page.goto("/?view=deep#exp-no-existe");
    await expect(deepPanel(page)).toBeVisible();
    await expect(page.locator(".bg-bg-subtle")).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("/?view=foo shows the summary and normalizes the URL to /", async ({ page }) => {
    await page.goto("/?view=foo");
    await expect(page.getByRole("button", { name: "30-second view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page).toHaveURL(/\/$/);
    await expect(summaryPanel(page)).toBeVisible();
  });

  test("a [n] reference in the summary opens the deep view at its section", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Deep dive" })).toBeVisible(); // hydrated
    await page.getByRole("link", { name: "Evidence for highlight 1" }).click();

    await expect(deepPanel(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Deep dive" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page).toHaveURL(/\/\?view=deep#exp-ubix$/);
    await expect(page.locator("#exp-ubix")).toBeInViewport();
  });

  test("Back after following a [n] reference returns to the summary and to /", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Deep dive" })).toBeVisible(); // hydrated
    await page.getByRole("link", { name: "Evidence for highlight 1" }).click();
    await expect(deepPanel(page)).toBeVisible();

    await page.goBack();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("button", { name: "30-second view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(summaryPanel(page)).toBeVisible();
    await expect(deepPanel(page)).toBeHidden();
  });

  test("keyboard: Tab to Deep dive, Space switches, and the focus ring is 2px", async ({
    page,
  }) => {
    await page.goto("/");
    const deepButton = page.getByRole("button", { name: "Deep dive" });
    await expect(deepButton).toBeVisible(); // hydrated

    // skip link → 30-second view → Deep dive
    for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
    await expect(deepButton).toBeFocused();
    await expect(deepButton).toHaveCSS("outline-width", "2px");
    await expect(deepButton).toHaveCSS("outline-style", "solid");

    await page.keyboard.press("Space");
    await expect(deepButton).toHaveAttribute("aria-pressed", "true");
    await expect(deepPanel(page)).toBeVisible();
  });

  test("5 quick alternating clicks end in the state of the last one", async ({ page }) => {
    await page.goto("/");
    const deepButton = page.getByRole("button", { name: "Deep dive" });
    const summaryButton = page.getByRole("button", { name: "30-second view" });
    await expect(deepButton).toBeVisible();

    // Five alternating clicks dispatched back to back, within the 300 ms budget of the story.
    const elapsed = await page.evaluate(() => {
      const buttons = Object.fromEntries(
        [...document.querySelectorAll("fieldset button")].map((b) => [b.textContent, b]),
      ) as Record<string, HTMLButtonElement>;
      const start = performance.now();
      for (const label of [
        "Deep dive",
        "30-second view",
        "Deep dive",
        "30-second view",
        "Deep dive",
      ]) {
        buttons[label]?.click();
      }
      return performance.now() - start;
    });
    expect(elapsed).toBeLessThan(300);

    await expect(deepButton).toHaveAttribute("aria-pressed", "true");
    await expect(summaryButton).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(/\/\?view=deep$/);
    await expect(deepPanel(page)).toBeVisible();
    await expect(summaryPanel(page)).toBeHidden();
  });

  test("clicking the option that is already active changes nothing", async ({ page }) => {
    await page.goto("/");
    const summaryButton = page.getByRole("button", { name: "30-second view" });
    await expect(summaryButton).toBeVisible();
    await summaryButton.click();
    await expect(summaryButton).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/\/$/);
  });
});
