import { expect, test } from "@playwright/test";

/** The deep panel is `display: none` until the toggle shows it; reveal it to measure it. */
async function revealDeepPanel(page: import("@playwright/test").Page) {
  await page.evaluate(() =>
    document.querySelector('[data-view-panel="deep"]')?.removeAttribute("data-inactive"),
  );
}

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

    const labels = await page
      .locator('[data-view-panel="deep"] p[aria-hidden="true"]')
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
