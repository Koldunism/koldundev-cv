import { expect, test } from "./fixtures";

const PHASES = [
  "Discovery",
  "Product",
  "UX",
  "Architecture",
  "Implementation",
  "Quality & Security",
  "Ops",
];

test.describe("How this was built (E02)", () => {
  test("answers 200 with one h1 and the seven phases in order", async ({ page }) => {
    const response = await page.goto("/how-this-was-built");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "How this was built" })).toBeVisible();
    const names = await page.getByRole("heading", { level: 3 }).allTextContents();
    expect(names).toEqual(PHASES);
  });

  test("does not offer Ask: it only answers about the CV", async ({ page }) => {
    await page.goto("/how-this-was-built");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /ask/i })).toHaveCount(0);
    await expect(page.getByRole("region", { name: /ask/i })).toHaveCount(0);
  });

  test("links each document to GitHub in a new tab", async ({ page }) => {
    await page.goto("/how-this-was-built");
    const prd = page.getByRole("link", { name: /PRD\.md/ });
    await expect(prd).toHaveAttribute(
      "href",
      "https://github.com/Koldunism/koldundev-cv/blob/main/docs/01-discovery/PRD.md",
    );
    await expect(prd).toHaveAttribute("target", "_blank");
    await expect(prd).toHaveAttribute("rel", "noopener noreferrer");
    await expect(prd).toContainText("(opens in a new tab)");
  });

  test("phase 06 jumps to the CI metrics of the page", async ({ page }) => {
    await page.goto("/how-this-was-built");
    await page.getByRole("link", { name: "CI metrics of this deploy ↓" }).click();
    await expect(page).toHaveURL(/#ci-metrics$/);
    await expect(
      page.getByRole("heading", { level: 2, name: "CI metrics of this deploy" }),
    ).toBeInViewport();
  });

  test("the back link returns to the document", async ({ page }) => {
    await page.goto("/how-this-was-built");
    await page.getByRole("link", { name: "← Back to the document" }).last().click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("the build stat and the footer of the document open the page", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("link", { name: /Built in \d+h over \d+ working days?, AI-first/ })
      .click();
    await expect(page).toHaveURL(/\/how-this-was-built$/);
    await expect(page.getByRole("heading", { level: 1, name: "How this was built" })).toBeVisible();

    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "How this was built" }).click();
    await expect(page).toHaveURL(/\/how-this-was-built$/);
  });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/how-this-was-built");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});
