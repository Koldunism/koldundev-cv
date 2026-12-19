import { expect, test } from "@playwright/test";

const GOOGLE_FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

test("fonts are self-hosted: no request reaches Google Fonts", async ({ page }) => {
  const googleRequests: string[] = [];
  page.on("request", (request) => {
    const { hostname } = new URL(request.url());
    if (GOOGLE_FONT_HOSTS.includes(hostname)) googleRequests.push(request.url());
  });

  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  expect(googleRequests).toEqual([]);
});

test("both DESIGN.md families load from our origin", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
  );
  expect(loaded.some((family) => family.includes("Newsreader"))).toBe(true);
  // Plex Mono is only fetched once some text uses it, so load it explicitly. Only the real family:
  // the generated "IBM Plex Mono Fallback" face is `local(Arial)`, absent on Linux CI runners.
  const monoStatuses = await page.evaluate(async () => {
    const faces = await document.fonts.load('500 14px "IBM Plex Mono"');
    return faces.map((f) => f.status);
  });
  expect(monoStatuses.length).toBeGreaterThan(0);
  expect(monoStatuses.every((status) => status === "loaded")).toBe(true);
});
