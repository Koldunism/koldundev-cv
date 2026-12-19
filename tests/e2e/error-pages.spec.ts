import { expect, test } from "@playwright/test";

// Strings that would reveal internals. The test route throws an error carrying all of them.
const FORBIDDEN = [
  /\bat [\w.<>]+ \(/,
  "/src/",
  "node_modules",
  "Error:",
  "secret-internal-detail",
  "SECRET_KEY",
  "process.env",
];

test.describe("404 page", () => {
  test("an unknown path answers HTTP 404 with the document-style copy and a link home", async ({
    page,
  }) => {
    const response = await page.goto("/no-existe");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "§404 — This section doesn't exist.",
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.getByRole("link", { name: "→ Back to the document" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("the 404 HTML carries no internals", async ({ request }) => {
    const html = await (await request.get("/no-existe")).text();

    for (const forbidden of FORBIDDEN) {
      expect(html).not.toMatch(
        typeof forbidden === "string"
          ? new RegExp(forbidden.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          : forbidden,
      );
    }
  });
});

test.describe("error boundary", () => {
  test("a render error shows the fallback with Reload, Email and LinkedIn, and no details", async ({
    page,
  }) => {
    await page.goto("/e2e-boom");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Something broke on this page.",
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Email", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "LinkedIn", exact: true })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );

    const html = await page.content();
    for (const forbidden of FORBIDDEN) {
      if (typeof forbidden === "string") expect(html).not.toContain(forbidden);
      else expect(html).not.toMatch(forbidden);
    }
  });

  test("Reload re-renders the page: the second attempt succeeds and the fallback goes away", async ({
    page,
  }) => {
    await page.goto("/e2e-boom");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Something broke on this page.",
    );

    await page.getByRole("button", { name: "Reload" }).click();

    await expect(page.getByText("Recovered after retry.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Something broke on this page." })).toHaveCount(
      0,
    );
  });
});
