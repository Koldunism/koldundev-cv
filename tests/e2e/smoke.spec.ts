import { expect, test } from "@playwright/test";

test('home responds 200 with <html lang="en">', async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
