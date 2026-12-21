import { expect, test } from "./fixtures";

// The CV never publishes a phone number, and never the old résumé file name.
const PHONE_PATTERN = /\+?\d[\d\s-]{8,}\d/;

test.describe("summary view (US-02)", () => {
  test("shows the blocks of scenario 1 in order", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Juan Gabriel Palermo");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

    const order = await page.evaluate(() => {
      const top = (el: Element | null) => (el ? el.getBoundingClientRect().top : Number.NaN);
      const byText = (text: string) =>
        [...document.querySelectorAll("main *")].find(
          (el) => el.children.length === 0 && el.textContent?.includes(text),
        ) ?? null;
      return [
        top(byText("DOC JGP-CV")),
        top(document.querySelector("h1")),
        top(byText("Software & Product Engineer")),
        top(byText("Software engineer with")),
        top(document.querySelector("#impact-heading")?.nextElementSibling ?? null),
        top(document.querySelector("#highlights-heading")?.nextElementSibling ?? null),
        top(document.querySelector("#stack-heading")?.nextElementSibling ?? null),
        top(byText("LinkedIn")),
      ];
    });
    expect(order.every((value) => Number.isFinite(value))).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("shows DocMeta, 3 numbered highlights and the four CTAs", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText(/^DOC JGP-CV · rev \d{4}\.\d{2}$/)).toBeVisible();
    // The header strip never prints an offset: it drifts with DST (the timezone widget derives it).
    await expect(page.getByText(/^DOC JGP-CV/).locator("xpath=..")).not.toContainText(/UTC[+-]\d/);

    const highlights = page.getByRole("list").filter({ hasText: "[1]" }).getByRole("listitem");
    await expect(highlights).toHaveCount(3);
    for (const n of [1, 2, 3]) {
      await expect(page.getByRole("link", { name: `Evidence for highlight ${n}` })).toHaveAttribute(
        "href",
        /^#[a-z0-9-]+$/,
      );
    }

    await expect(
      page.getByRole("main").getByRole("button", { name: "Ask this document" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Check fit with your role" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Email" })).toHaveAttribute("href", /^mailto:/);
    await expect(page.getByRole("link", { name: "LinkedIn", exact: true })).toHaveAttribute(
      "href",
      /^https:\/\/www\.linkedin\.com\//,
    );
  });

  test("/?view=foo shows the summary view", async ({ page }) => {
    const response = await page.goto("/?view=foo");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Juan Gabriel Palermo");
    await expect(page.getByRole("heading", { name: "Highlights" })).toBeAttached();
  });

  test("HTML has no phone number, no résumé file name and no literal email", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    expect(html).not.toMatch(PHONE_PATTERN);
    expect(html).not.toContain("Resume 2026");
    // Not a bare "@": React's payload has "$@1b" references, and `next dev` adds module paths
    // like "next@16.5.3_@playwright+test". An address needs an alphabetic TLD.
    expect(html).not.toMatch(/[\w.+-]+@[a-z0-9-]+(\.[a-z]{2,})+/i);
    expect(html).toContain("[at]");
  });

  test("375px: ImpactStats is a 2×2 grid with figures of at least 48px", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile viewport only");
    await page.goto("/");

    const stats = page.locator("#impact-heading + ul > li");
    await expect(stats).toHaveCount(4);

    const boxes = await stats.evaluateAll((items) =>
      items.map((item) => {
        const { top, left } = item.getBoundingClientRect();
        const figure = item.querySelector("span");
        return {
          top: Math.round(top),
          left: Math.round(left),
          fontSize: figure ? Number.parseFloat(getComputedStyle(figure).fontSize) : 0,
        };
      }),
    );
    expect(new Set(boxes.map((b) => b.top)).size).toBe(2);
    expect(new Set(boxes.map((b) => b.left)).size).toBe(2);
    for (const box of boxes) expect(box.fontSize).toBeGreaterThanOrEqual(48);

    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflows).toBe(false);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the CV stays readable, the noscript line shows and interactive CTAs are absent", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Juan Gabriel Palermo");
    // Playwright's "JS disabled" does not change how Chromium parses <noscript> (it stays
    // `display: none` raw text), so its presence in the DOM is checked, not its visibility.
    const noscriptText = await page
      .locator("noscript")
      .first()
      .evaluate((el) => el.textContent);
    expect(noscriptText).toContain("Interactive features need JavaScript. The full CV is below.");
    await expect(page.getByRole("button", { name: "Ask this document" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Check fit with your role" })).toHaveCount(0);
    expect(noscriptText).toMatch(/Email: \S+ \[at\] \S+ \[dot\] \S+/);
  });
});

// Real devices: small phones, phones, tablets (portrait and landscape), laptops, desktops and
// large monitors. The layout must never scroll sideways and must use the width it has.
const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 414, height: 896 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
];

test.describe("responsive layout", () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.width}px: no sideways scroll, content uses the layout width`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "viewports are set explicitly here");
      await page.setViewportSize(viewport);
      await page.goto("/");
      // The document's own CTA: below 1280 px the Ask dock adds a second one in the bottom bar.
      await expect(
        page.getByRole("main").getByRole("button", { name: "Ask this document" }),
      ).toBeVisible();

      const layout = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
        const stats = box("#impact-heading + ul");
        const main = document.querySelector("main") as HTMLElement;
        const mainStyle = getComputedStyle(main);
        const contentWidth =
          main.clientWidth -
          Number.parseFloat(mainStyle.paddingLeft) -
          Number.parseFloat(mainStyle.paddingRight);
        const lefts = [...document.querySelectorAll("#highlights-heading + ol > li")].map((item) =>
          Math.round(item.getBoundingClientRect().left),
        );
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          statsWidth: Math.round(stats?.width ?? 0),
          contentWidth: Math.round(contentWidth),
          highlightColumns: new Set(lefts).size,
        };
      });

      expect(layout.overflowX).toBe(false);
      // ImpactStats spans the whole content box of <main>, whatever the screen.
      expect(Math.abs(layout.statsWidth - layout.contentWidth)).toBeLessThanOrEqual(1);
      // The 3 highlights sit side by side from the desktop breakpoint (1280px) up.
      expect(layout.highlightColumns).toBe(viewport.width >= 1280 ? 3 : 1);
    });
  }
});
