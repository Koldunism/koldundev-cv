import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const LINKEDIN = "https://www.linkedin.com/in/juan-gabriel-palermo";

async function hydrated(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Email", exact: true })).toBeVisible();
}

test.describe("contact actions (US-05 T01)", () => {
  test("the served HTML and the RSC payload never contain the literal address", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();

    expect(html).not.toMatch(/[A-Za-z0-9._-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/);
    expect(html).toContain("[at]"); // the readable form for visitors without JavaScript
  });

  test("Email opens a mailto with the encoded subject", async ({ page }) => {
    await hydrated(page);

    const href = await page.getByRole("link", { name: "Email", exact: true }).getAttribute("href");

    expect(href).toMatch(
      /^mailto:[^@\s]+@[^@\s]+\?subject=Your%20CV%20%E2%80%94%20let%27s%20talk$/,
    );
  });

  test("LinkedIn opens in a new tab with noopener noreferrer", async ({ page }) => {
    await hydrated(page);

    const link = page.getByRole("link", { name: "LinkedIn", exact: true });

    await expect(link).toHaveAttribute("href", LINKEDIN);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("Copy email writes the address, shows Copied ✓ for 2 s, and 3 quick clicks stay one message", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await hydrated(page);
    const copy = page.getByRole("button", { name: /^Cop(y email|ied ✓)$/ });

    await copy.click();
    await copy.click();
    await copy.click();

    const status = page.getByRole("status");
    await expect(status).toHaveCount(1);
    await expect(status).toHaveText("Email copied to clipboard");
    await expect(page.getByRole("button", { name: "Copied ✓" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^[^@\s]+@[^@\s]+$/);
    await expect(page.getByRole("button", { name: "Copy email" })).toBeVisible({ timeout: 4000 });
    await expect(status).toHaveText("");
  });

  test("every click restarts the 2 s timer: Copied ✓ is still there 3 s after the first click", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.clock.install();
    await hydrated(page);
    const copy = page.getByRole("button", { name: /^Cop(y email|ied ✓)$/ });

    await copy.click(); // t = 0
    await page.clock.runFor(1500);
    await copy.click(); // t = 1.5 s: restarts the timer
    await page.clock.runFor(1500); // t = 3 s: the first timer would be long gone

    await expect(page.getByRole("button", { name: "Copied ✓" })).toBeVisible();
    await page.clock.runFor(600); // 2.1 s after the last click

    await expect(page.getByRole("button", { name: "Copy email" })).toBeVisible();
  });

  test("Copy email keeps the button width while the label flips (no layout shift)", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await hydrated(page);
    const copy = page.getByRole("button", { name: /^Cop(y email|ied ✓)$/ });
    const before = (await copy.boundingBox())?.width;

    await copy.click();
    await expect(page.getByRole("button", { name: "Copied ✓" })).toBeVisible();

    expect((await copy.boundingBox())?.width).toBe(before);
  });

  test("when the clipboard rejects, it says so and shows the address as selectable text", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: () => Promise.reject(new Error("denied")) },
      });
    });
    await hydrated(page);

    await page.getByRole("button", { name: "Copy email" }).click();

    const alert = page.getByRole("alert").filter({ hasText: "copy" });
    await expect(alert).toContainText("Couldn't copy — select the address above");
    await expect(alert).toContainText(/[^@\s]+@[^@\s]+/);
  });

  test("when there is no clipboard API at all, it fails the same way instead of throwing", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: undefined });
    });
    await hydrated(page);

    await page.getByRole("button", { name: "Copy email" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "copy" })).toContainText(
      "Couldn't copy",
    );
    expect(errors).toEqual([]);
  });

  test("the footer carries the document id and a LinkedIn link", async ({ page }) => {
    await page.goto("/");

    const footer = page.getByRole("contentinfo");

    await expect(footer).toContainText(/end of doc jgp-cv/i);
    await expect(footer.getByRole("link", { name: "LinkedIn profile" })).toHaveAttribute(
      "href",
      LINKEDIN,
    );
  });
});
