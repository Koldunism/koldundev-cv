import { expect, test } from "./fixtures";

const FOOTER =
  "Privacy: no cookies. Anonymous usage analytics. Questions asked to 'Ask this document' are kept up to 90 days; job descriptions are never stored. → Privacy notice";

test.describe("privacy notice (E05-US02)", () => {
  test("/privacy answers 200 with the four sections and one h1", async ({ page }) => {
    const response = await page.goto("/privacy");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy notice" })).toBeVisible();
    for (const name of ["§1 What is collected", "§2 Why", "§3 Retention", "§4 Contact to delete"]) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await expect(page.getByText("kept up to 90 days and then permanently deleted")).toBeVisible();
  });

  test("the address to delete data is assembled in the browser, not in the HTML", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/privacy")).text();
    expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    await page.goto("/privacy");
    await expect(page.locator("#contact")).toBeVisible();
    await expect(page.locator("section[aria-labelledby=contact] .select-all")).toContainText("@");
  });

  test("the footer of the document carries the exact sentence and links to /privacy", async ({
    page,
  }) => {
    await page.goto("/");
    const line = page.getByTestId("privacy-line");
    await expect(line).toHaveText(FOOTER);
    await line.getByRole("link", { name: "→ Privacy notice" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy notice" })).toBeVisible();
  });

  test("the 404 page has the same footer sentence", async ({ page }) => {
    await page.goto("/nope");
    await expect(page.getByTestId("privacy-line")).toHaveText(FOOTER);
  });

  test("renders cleanly: no overflow, clean console, sends a $pageview", async ({
    page,
    posthogRequests,
  }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect
      .poll(() => posthogRequests.some((request) => request.body.includes("$pageview")), {
        timeout: 15_000,
      })
      .toBe(true);
    expect(problems).toEqual([]);
  });
});
