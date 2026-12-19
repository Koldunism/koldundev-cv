import { expect, test } from "@playwright/test";

test.describe("print sheet (US-05 T02)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Deep dive" })).toBeVisible(); // hydrated
    await page.emulateMedia({ media: "print" });
  });

  test("interactive controls are not visible", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Deep dive" })).toBeHidden();
    await expect(page.getByRole("button", { name: "30-second view" })).toBeHidden();
    await expect(page.getByTestId("timezone-widget")).toBeHidden();
    await expect(page.getByRole("button", { name: "Copy email" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Ask this document" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeHidden();
  });

  test("the deep view prints even though the summary is the active view on screen", async ({
    page,
  }) => {
    await expect(page.locator('[data-view-panel="summary"]')).toBeHidden();
    await expect(page.locator("#exp-santander")).toBeVisible();
    await expect(page.locator("#exp-ubix")).toBeVisible();
  });

  test("the LinkedIn URL is printed as text", async ({ page }) => {
    const content = await page
      .getByRole("link", { name: "LinkedIn profile" })
      .evaluate((link) => getComputedStyle(link, "::after").content);

    expect(content).toContain("https://www.linkedin.com/in/juan-gabriel-palermo");
  });

  test("ink is black on white", async ({ page }) => {
    const colors = await page.evaluate(() => ({
      heading: getComputedStyle(document.querySelector("h1") as Element).color,
      body: getComputedStyle(document.body).backgroundColor,
    }));

    expect(colors.heading).toBe("rgb(0, 0, 0)");
    expect(colors.body).toMatch(/^(rgb\(255, 255, 255\)|rgba\(0, 0, 0, 0\))$/);
  });

  test("an experience entry does not break across pages", async ({ page }) => {
    await expect(page.locator("#exp-santander")).toHaveCSS("break-inside", "avoid");
  });
});
