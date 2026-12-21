import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * 429 and 503 of Ask (E03-US03) through the real /api/ask route: the E2E build's scripted
 * limiter answers by visitor IP (src/modules/ask/infrastructure/e2e-doubles.ts).
 */
const IPS = { rateLimited: "198.51.100.29", budget: "198.51.100.53" };
const QUESTION = "Has he led engineering teams?";

async function openAsk(page: Page, info: TestInfo): Promise<Locator> {
  await page.goto("/");
  if (info.project.name === "mobile") {
    await page.getByRole("button", { name: "Ask this document" }).last().click();
    return page.getByRole("dialog", { name: "Ask this document" });
  }
  return page.getByRole("complementary", { name: "Ask this document" });
}

test("over the limit: countdown, input paused, then the question comes back", async ({
  page,
}, info) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": IPS.rateLimited });
  await page.clock.install();
  const panel = await openAsk(page, info);
  await panel.getByLabel("Your question").fill(QUESTION);
  await panel.getByRole("button", { name: "Send" }).click();

  await expect(
    panel.getByText(
      "You've reached the question limit for now. Try again in 01:05, or read the full CV below.",
    ),
  ).toBeVisible();
  const input = panel.getByLabel("Your question");
  await expect(input).toBeDisabled();
  await expect(input).toHaveAttribute("placeholder", "Questions paused — 01:05");
  await expect(panel.getByRole("button", { name: "Send" })).toBeDisabled();

  await page.clock.fastForward(30_000);
  await expect(panel.getByText(/Try again in 00:35/)).toBeVisible();

  await page.clock.fastForward(36_000);
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue(QUESTION);
});

test("budget spent: Ask rests for the day and the input stays closed", async ({ page }, info) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": IPS.budget });
  const panel = await openAsk(page, info);
  await panel.getByLabel("Your question").fill(QUESTION);
  await panel.getByRole("button", { name: "Send" }).click();

  await expect(
    panel.getByText(
      "Ask is resting for today (daily budget reached). The full CV and Job Fit's evidence are below.",
    ),
  ).toBeVisible();
  const input = panel.getByLabel("Your question");
  await expect(input).toBeDisabled();
  await expect(input).toHaveAttribute("placeholder", "Back tomorrow (00:00 UTC)");
});
