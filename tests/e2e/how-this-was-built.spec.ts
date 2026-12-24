import { eventsOf, expect, test } from "./fixtures";

// posthog-js batches events and flushes every few seconds.
const FLUSH = { timeout: 15_000 };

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

  test("loads without console errors or page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/how-this-was-built");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("privacy-line")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("opening a document reports which artifact was opened, and nothing else", async ({
    page,
    context,
    posthogRequests,
  }) => {
    // GitHub is a third party: the new tab is answered locally, never fetched for real.
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<title>GitHub</title>" }),
    );
    await page.goto("/how-this-was-built");
    await expect
      .poll(() => eventsOf(posthogRequests).map((e) => e.event), FLUSH)
      .toContain("$pageview");

    const tab = context.waitForEvent("page");
    await page.getByRole("link", { name: /PRD\.md/ }).click();
    await (await tab).close();

    await expect
      .poll(
        () =>
          eventsOf(posthogRequests)
            .filter((e) => e.event === "build_artifact_opened")
            .map((e) => e.properties.artifact),
        FLUSH,
      )
      .toEqual(["prd"]);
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
    await page.getByRole("link", { name: "CI metrics of this deploy", exact: true }).click();
    await expect(page).toHaveURL(/#ci-metrics$/);
    await expect(
      page.getByRole("heading", { level: 2, name: "CI metrics of this deploy" }),
    ).toBeInViewport();
  });

  // The page is static: only the visitor's clock can tell that nothing was deployed for a while.
  // The date comes from build-with-metrics.mjs.
  for (const { when, now, notices } of [
    { when: "30 days after the last CI run", now: "2027-01-20T18:57:53.735Z", notices: 0 },
    { when: "31 days after the last CI run", now: "2027-01-21T18:57:53.735Z", notices: 1 },
  ])
    test(`${notices ? "warns" : "does not warn"} that metrics are old ${when}`, async ({
      page,
    }) => {
      await page.clock.setFixedTime(new Date(now));
      await page.goto("/how-this-was-built");
      await expect(page.getByText("340 / 341 passed")).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(page.getByText("Last updated 2026-12-21")).toHaveCount(notices);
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
