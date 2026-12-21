import { expect, test } from "./fixtures";

/**
 * #98: an Ask citation to the profile lands where the cited fact is visible. The chips are plain
 * links to `#profile`, `#availability` and `#key-figures`, so following the hash is the contract.
 */
const summaryPanel = (page: import("@playwright/test").Page) =>
  page.locator('[data-view-panel="summary"]');
const deepPanel = (page: import("@playwright/test").Page) =>
  page.locator('[data-view-panel="deep"]');

test.describe("profile citations land on the visible fact (#98)", () => {
  test("#profile keeps the deep view and highlights the header", async ({ page }) => {
    await page.goto("/?view=deep#profile");
    const header = page.locator("#profile");

    await expect(deepPanel(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Deep dive" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(header).toHaveClass(/bg-bg-subtle/);
    await expect(header).toBeInViewport();
    await expect(page).toHaveURL(/\?view=deep#profile$/);
  });

  test("#availability keeps the summary and highlights the DocMeta strip", async ({ page }) => {
    await page.goto("/#availability");
    const strip = page.locator("#availability");

    await expect(summaryPanel(page)).toBeVisible();
    await expect(strip).toHaveClass(/bg-bg-subtle/);
    await expect(strip).toContainText("Barcelona");
    await expect(strip).toBeInViewport();
  });

  test("#key-figures switches the deep view to the summary and highlights the stats", async ({
    page,
  }) => {
    await page.goto("/?view=deep");
    const summaryButton = page.getByRole("button", { name: "30-second view" });
    await expect(page.getByRole("button", { name: "Deep dive" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // What a citation chip does: follow the link to the anchor.
    await page.evaluate(() => {
      window.location.hash = "key-figures";
    });

    const stats = page.locator("#key-figures");
    await expect(summaryButton).toHaveAttribute("aria-pressed", "true");
    await expect(summaryPanel(page)).toBeVisible();
    await expect(deepPanel(page)).toBeHidden();
    await expect(page).toHaveURL(/\/#key-figures$/);
    await expect(stats).toHaveClass(/bg-bg-subtle/);
    await expect(stats).toBeInViewport();
    await expect(stats).toContainText("7+");
  });

  test("/?view=deep#key-figures opens the summary on load", async ({ page }) => {
    await page.goto("/?view=deep#key-figures");
    await expect(summaryPanel(page)).toBeVisible();
    await expect(page).toHaveURL(/\/#key-figures$/);
    await expect(page.locator("#key-figures")).toHaveClass(/bg-bg-subtle/);
  });
});
