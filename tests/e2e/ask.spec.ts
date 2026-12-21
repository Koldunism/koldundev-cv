import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * "Ask my CV" against the real /api/ask route. The E2E build (E2E=1) answers with scripted
 * doubles instead of the paid model; a marker in the question picks the scenario
 * (src/modules/ask/infrastructure/e2e-doubles.ts). Our own backend is never mocked.
 */
const MARKER = {
  refusal: "[e2e:refusal]",
  upstream: "[e2e:upstream]",
  midstreamError: "[e2e:midstream-error]",
  slow: "[e2e:slow]",
  html: "[e2e:html]",
};

const isMobile = (info: TestInfo) => info.project.name === "mobile";

/** Opens Ask the way each layout offers it and returns its region. */
async function openAsk(page: Page, info: TestInfo): Promise<Locator> {
  await page.goto("/");
  if (isMobile(info)) {
    // The bottom bar comes after the document, so it is the last "Ask this document" button.
    await page.getByRole("button", { name: "Ask this document" }).last().click();
    const sheet = page.getByRole("dialog", { name: "Ask this document" });
    await expect(sheet).toBeVisible();
    return sheet;
  }
  const aside = page.getByRole("complementary", { name: "Ask this document" });
  await expect(aside).toBeVisible();
  return aside;
}

function askRequests(page: Page): { count: () => number } {
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/ask") count += 1;
  });
  return { count: () => count };
}

async function send(panel: Locator, question: string) {
  await panel.getByLabel("Your question").fill(question);
  await panel.getByRole("button", { name: "Send" }).click();
}

test.describe("Ask this document", () => {
  test("a suggested question streams an answer whose chip leads to the cited section", async ({
    page,
  }, info) => {
    const panel = await openAsk(page, info);
    await panel.getByRole("button", { name: "Has he led engineering teams?" }).click();

    const thread = panel.getByRole("article");
    await expect(thread.getByText("> Has he led engineering teams?")).toBeVisible();
    await expect(thread.getByText("Scripted answer: he leads a team of developers.")).toBeVisible();
    // The label is the CV's short name of the company, numbered like the deep view.
    const chip = panel.getByRole("link", { name: "Source: §1.1 UBIX" });
    await expect(chip).toHaveAttribute("href", "#exp-ubix");
    await expect(panel.getByText(/s · 1 source$/)).toBeVisible();

    await chip.click();
    await expect(page).toHaveURL(/\?view=deep#exp-ubix$/);
    await expect(page.locator("#exp-ubix")).toBeInViewport();
    if (isMobile(info)) {
      // The sheet minimizes so the section is readable; the bar keeps the last question.
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(page.getByRole("button", { name: "Expand" })).toBeVisible();
      await page.getByRole("button", { name: "Expand" }).click();
      await expect(page.getByRole("dialog", { name: "Ask this document" })).toBeVisible();
    }
  });

  test("closing the sheet with Escape returns focus to the bar", async ({ page }, info) => {
    test.skip(!isMobile(info), "the sheet exists only below 1280 px");
    const panel = await openAsk(page, info);
    await send(panel, "Has he led teams?");
    await expect(panel.getByRole("article").getByText("Scripted answer")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    // The button that opened the sheet is gone (the bar now shows the question), so focus
    // must not fall back to the top of the page.
    await expect(page.getByRole("button", { name: "Expand" })).toBeFocused();
  });

  test("a 501-character question shows the validation message and sends nothing", async ({
    page,
  }, info) => {
    const requests = askRequests(page);
    const panel = await openAsk(page, info);
    const input = panel.getByLabel("Your question");
    await input.fill("a".repeat(501));
    await panel.getByRole("button", { name: "Send" }).click();

    await expect(panel.getByText("Type a question (max 500 characters).")).toBeVisible();
    await expect(input).toHaveValue("a".repeat(501));
    await expect(input).toHaveAttribute("aria-invalid", "true");
    expect(requests.count()).toBe(0);
  });

  test("a double click on Send sends one request", async ({ page }, info) => {
    const requests = askRequests(page);
    const panel = await openAsk(page, info);
    await panel.getByLabel("Your question").fill("Has he led engineering teams?");
    await panel.getByRole("button", { name: "Send" }).dblclick();

    await expect(
      panel.getByRole("article").getByText("Scripted answer: he leads a team of developers."),
    ).toBeVisible();
    expect(requests.count()).toBe(1);
  });

  test("an upstream error keeps the question and Retry asks again", async ({ page }, info) => {
    const requests = askRequests(page);
    const panel = await openAsk(page, info);
    const question = `What did he build at Santander? ${MARKER.upstream}`;
    await send(panel, question);

    await expect(
      panel.getByText("Something went wrong on my side. Your question is still here."),
    ).toBeVisible();
    await expect(panel.getByLabel("Your question")).toHaveValue(question);
    await panel.getByRole("button", { name: "Retry" }).click();
    await expect.poll(() => requests.count()).toBe(2);
    await expect(panel.getByRole("button", { name: "Retry" })).toBeVisible();
  });

  test("an error in the middle of the answer drops the partial text", async ({ page }, info) => {
    const panel = await openAsk(page, info);
    await send(panel, `Has he led teams? ${MARKER.midstreamError}`);

    await expect(panel.getByText(/^✕\s*Something went wrong$/)).toBeVisible();
    await expect(panel.getByText("Scripted answer")).toHaveCount(0);
  });

  test("a slow answer says it is still thinking, and Stop aborts the request", async ({
    page,
  }, info) => {
    const panel = await openAsk(page, info);
    const question = `Has he led teams? ${MARKER.slow}`;
    await send(panel, question);

    await expect(panel.getByRole("button", { name: "Stop" })).toBeVisible();
    // The scripted model waits 20 s; the notice appears at 8 s of real time.
    await expect(panel.getByText("Still thinking…")).toBeVisible({ timeout: 12_000 });

    const aborted = page.waitForEvent(
      "requestfailed",
      (request) => new URL(request.url()).pathname === "/api/ask",
    );
    await panel.getByRole("button", { name: "Stop" }).click();
    await aborted;
    await expect(panel.getByLabel("Your question")).toHaveValue(question);
    await expect(panel.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  test("markup in an answer is shown as text, never run", async ({ page }, info) => {
    const panel = await openAsk(page, info);
    await send(panel, `Show me markup ${MARKER.html}`);

    await expect(
      panel.getByRole("article").getByText('<img src=x onerror="window.__xss=1"> stays text.'),
    ).toBeVisible();
    await expect(panel.locator("img")).toHaveCount(0);
    expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined();
  });

  test("a refusal shows the standard answer without sources", async ({ page }, info) => {
    const panel = await openAsk(page, info);
    await send(panel, `What is his salary expectation? ${MARKER.refusal}`);

    const thread = panel.getByRole("article");
    await expect(thread.getByText(/^That isn't in Juan's verified CV data/)).toBeVisible();
    await expect(thread.getByText(/\d source/)).toHaveCount(0);
  });

  test("the answer is announced once complete", async ({ page }, info) => {
    const panel = await openAsk(page, info);
    await send(panel, "Has he led engineering teams?");
    await expect(panel.locator("[aria-live=polite]")).toHaveText(
      "Scripted answer: he leads a team of developers.",
    );
  });
});
