import type { Locator, Page } from "@playwright/test";
import { eventsOf, expect, test } from "./fixtures";

/**
 * Job Fit (E-04) through the real /api/job-fit route: the E2E build swaps only the paid LLM and
 * the limiter for scripted doubles (src/modules/job-fit/infrastructure/e2e-doubles.ts). A marker
 * in the text picks the scenario; the visitor IP picks 429/503.
 */
const IPS = { rateLimited: "192.0.2.29", budget: "192.0.2.53" };
const JD = `Senior Backend Engineer. ${"We need Node.js, PostgreSQL, AWS and Kubernetes. ".repeat(6)}`;
const FLUSH = { timeout: 15_000 };

async function openJobFit(page: Page): Promise<Locator> {
  await page.goto("/");
  await page.getByRole("button", { name: "Check fit with your role" }).click();
  const dialog = page.getByRole("dialog", { name: "Check fit with your role" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function analyze(dialog: Locator, text: string) {
  await dialog.getByLabel("Job description").fill(text);
  await dialog.getByRole("button", { name: "Analyze" }).click();
}

const visible = (locator: Locator) => locator.filter({ visible: true });

test("maps each requirement to evidence or an honest gap (US-01 #1, US-02)", async ({
  page,
  posthogRequests,
}) => {
  const dialog = await openJobFit(page);
  await expect(dialog.getByLabel("Job description")).toBeFocused();
  await analyze(dialog, JD);

  const summary = dialog.getByText(/requirements with evidence/);
  await expect(summary).toHaveText("3 of 4 requirements with evidence · 1 honest gap");
  await expect(summary).toBeFocused();
  await expect(visible(dialog.getByText("Kubernetes in production"))).toBeVisible();
  await expect(visible(dialog.getByText("No evidence in my CV"))).toBeVisible();
  await expect(
    visible(dialog.getByText("Note: The AWS migration is still in progress.")),
  ).toBeVisible();
  await expect(visible(dialog.getByRole("link", { name: "Source: §1.2 Santander" }))).toBeVisible();
  // The invented quote never reaches the page: the server dropped it and degraded the row.
  await expect(dialog.getByText("managed 20 engineers")).toHaveCount(0);
  await expect(visible(dialog.getByText("◐ Partial"))).toHaveCount(2);

  await expect
    .poll(() => eventsOf(posthogRequests).find((e) => e.event === "job_fit_completed"), FLUSH)
    .toBeTruthy();
  const completed = eventsOf(posthogRequests).find((e) => e.event === "job_fit_completed");
  expect(completed?.properties).toMatchObject({
    requirements_count: 4,
    matched_count: 3,
    gap_count: 1,
  });
  expect(JSON.stringify(eventsOf(posthogRequests))).not.toContain("Senior Backend Engineer");
});

test("checks the length before sending (US-01 #2)", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/job-fit")) posts.push(request.method());
  });
  const dialog = await openJobFit(page);
  await analyze(dialog, "Senior engineer, Node.js and AWS.");
  await expect(
    dialog.getByText("That looks too short to be a job description (min 200 characters)."),
  ).toBeVisible();
  await expect(dialog.getByLabel("Job description")).toHaveAttribute("aria-invalid", "true");

  await analyze(dialog, "a".repeat(6001));
  await expect(
    dialog.getByText("Please trim it to 6,000 characters (requirements section is enough)."),
  ).toBeVisible();
  expect(posts).toEqual([]);
});

test("asks for a real job description and keeps the text (US-01 #3)", async ({ page }) => {
  const dialog = await openJobFit(page);
  const text = `${JD} [e2e:not-a-jd]`;
  await analyze(dialog, text);
  await expect(
    dialog.getByText(
      "I couldn't find job requirements in that text. Paste a job description to compare.",
    ),
  ).toBeVisible();
  await expect(dialog.getByLabel("Job description")).toHaveValue(text);
});

test("a provider failure keeps the text and offers Retry (US-01 #4)", async ({ page }) => {
  const dialog = await openJobFit(page);
  await analyze(dialog, `${JD} [e2e:upstream]`);
  await expect(
    dialog.getByText("The analysis failed on my side. Your text is still here."),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(dialog.getByLabel("Job description")).toHaveValue(`${JD} [e2e:upstream]`);
});

test("shows the 20 most specific requirements (US-01 #5)", async ({ page }) => {
  const dialog = await openJobFit(page);
  await analyze(dialog, `${JD} [e2e:over20]`);
  await expect(dialog.getByText("Showing the 20 most specific requirements.")).toBeVisible();
  await expect(visible(dialog.getByText(/^Scripted requirement \d+$/))).toHaveCount(20);
});

test("slow analysis: after 20 s it offers Cancel, which keeps the text", async ({ page }) => {
  await page.clock.install();
  const dialog = await openJobFit(page);
  await analyze(dialog, `${JD} [e2e:slow]`);
  await expect(dialog.getByRole("button", { name: "Analyzing…" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toHaveCount(0);

  await page.clock.fastForward(21_000);
  await expect(dialog.getByText("Taking longer than usual…").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog.getByRole("button", { name: "Analyze" })).toBeEnabled();
  await expect(dialog.getByLabel("Job description")).toHaveValue(`${JD} [e2e:slow]`);
});

test("over the limit: countdown, Analyze paused (US-01 §4)", async ({ page, posthogRequests }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": IPS.rateLimited });
  const dialog = await openJobFit(page);
  await analyze(dialog, JD);
  await expect(
    dialog.getByText("Job Fit is limited to 3 analyses per hour. Try again in 01:05."),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Analyze" })).toBeDisabled();
  await expect
    .poll(
      () =>
        eventsOf(posthogRequests).find((e) => e.event === "chat_rate_limited")?.properties.feature,
      FLUSH,
    )
    .toBe("job_fit");
});

test("budget spent: Job Fit rests for the day", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": IPS.budget });
  const dialog = await openJobFit(page);
  await analyze(dialog, JD);
  await expect(
    dialog.getByText("Job Fit is resting for today (daily budget reached)."),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Analyze" })).toBeDisabled();
});

test("a citation leads to the section and back to the same results", async ({ page }) => {
  const dialog = await openJobFit(page);
  await analyze(dialog, JD);
  await visible(dialog.getByRole("link", { name: "Source: §1.2 Santander" })).click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#exp-santander$/);
  await expect(page.locator("#exp-santander")).toBeInViewport();
  await page.getByRole("button", { name: "Back to Job Fit results" }).click();
  await expect(dialog.getByText("3 of 4 requirements with evidence · 1 honest gap")).toBeVisible();
});

test("closing CTAs: email without the job description, follow-up in Ask", async ({
  page,
}, info) => {
  const dialog = await openJobFit(page);
  await analyze(dialog, JD);
  const email = dialog.getByRole("link", { name: "Email me about this role" });
  const href = await email.getAttribute("href");
  expect(href).toMatch(/^mailto:[^?]+\?subject=About%20your%20fit%20for%20a%20role$/);

  await dialog.getByRole("button", { name: "Ask a follow-up" }).click();
  await expect(dialog).toBeHidden();
  if (info.project.name === "mobile") {
    await expect(page.getByRole("dialog", { name: "Ask this document" })).toBeVisible();
  } else {
    await expect(page.getByLabel("Your question")).toBeFocused();
  }
});

test("Close and Escape keep the results for the next opening; one scroll, no overflow", async ({
  page,
}) => {
  const dialog = await openJobFit(page);
  await analyze(dialog, JD);
  await expect(dialog.getByText(/requirements with evidence/)).toBeVisible();
  // Only the content scrolls: a second scrollbar on the drawer itself was a real bug.
  const overflow = await dialog.evaluate((element) => {
    const content = element.firstElementChild as HTMLElement;
    return {
      drawer: element.scrollHeight - element.clientHeight,
      sideways: content.scrollWidth - content.clientWidth,
    };
  });
  expect(overflow).toEqual({ drawer: 0, sideways: 0 });

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Check fit with your role" }).click();
  await expect(dialog.getByText("3 of 4 requirements with evidence · 1 honest gap")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});
