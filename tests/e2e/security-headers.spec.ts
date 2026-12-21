import { expect, POSTHOG_URL, test } from "./fixtures";

function directives(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, ...values] = part.split(/\s+/);
        return [name, values];
      }),
  );
}

test.describe("security headers on the real build (US-03 T03)", () => {
  test("/ answers the five headers with their exact values", async ({ request }) => {
    const response = await request.get("/");
    const header = (name: string) => response.headers()[name];

    expect(header("x-content-type-options")).toBe("nosniff");
    expect(header("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(header("permissions-policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(header("strict-transport-security")).toBe("max-age=63072000; includeSubDomains");

    const csp = directives(header("content-security-policy") ?? "");
    expect(csp["default-src"]).toEqual(["'self'"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["base-uri"]).toEqual(["'self'"]);
    expect(csp["connect-src"]?.[0]).toBe("'self'");
  });

  test("script-src is 'self' plus build hashes: no unsafe-inline, no unsafe-eval", async ({
    request,
  }) => {
    const csp = directives((await request.get("/")).headers()["content-security-policy"] ?? "");
    const scripts = csp["script-src"] ?? [];

    expect(scripts[0]).toBe("'self'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts.length, "inline scripts are allowed by hash").toBeGreaterThan(1);
    for (const hash of scripts.slice(1)) expect(hash).toMatch(/^'sha256-[A-Za-z0-9+/]{43}='$/);
  });

  test("every inline script of the served page is covered by a hash", async ({ request }) => {
    const response = await request.get("/");
    const html = await response.text();
    const csp = directives(response.headers()["content-security-policy"] ?? "");
    const allowed = new Set(csp["script-src"]);
    const { createHash } = await import("node:crypto");

    const bodies = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
      .filter(([, attributes]) => !/application\/(ld\+)?json/.test(attributes ?? ""))
      .map(([, , body]) => body ?? "");
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) {
      const hash = `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
      expect(allowed.has(hash), `${hash} is in script-src`).toBe(true);
    }
  });

  test("the page hydrates under the CSP: the view toggle works and the console is clean", async ({
    page,
  }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(String(error)));

    for (const path of ["/", "/?view=deep"]) await page.goto(path);
    await page.goto("/");
    await page.getByRole("button", { name: "Deep dive" }).click();
    await expect(page.getByRole("button", { name: "Deep dive" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    expect(problems, "no CSP violations or errors").toEqual([]);
  });

  test("opening Ask and streaming an answer raises no CSP violation", async ({ page }, info) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(String(error)));

    await page.goto("/");
    let panel = page.getByRole("complementary", { name: "Ask this document" });
    if (info.project.name === "mobile") {
      // The bottom bar comes after the document, so it is the last "Ask this document" button.
      await page.getByRole("button", { name: "Ask this document" }).last().click();
      panel = page.getByRole("dialog", { name: "Ask this document" });
    }
    await panel.getByRole("button", { name: "Has he led engineering teams?" }).click();
    await expect(panel.getByRole("link", { name: /^Source: / }).first()).toBeVisible();

    expect(problems, "no CSP violations or errors").toEqual([]);
  });

  test("/api/ask answers GET with 405", async ({ request }) => {
    const response = await request.get("/api/ask");
    expect(response.status()).toBe(405);
  });

  test("/api/ask answers a POST from another origin with 403", async ({ request }) => {
    const response = await request.post("/api/ask", {
      headers: { origin: "https://evil.example" },
      data: { question: "Has he led engineering teams?", history: [] },
    });

    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({ code: "FORBIDDEN_ORIGIN" });
  });

  test("/api/ask answers a text/plain POST with 415 and no internal details", async ({
    request,
    baseURL,
  }) => {
    const response = await request.post("/api/ask", {
      headers: { "content-type": "text/plain", origin: new URL(baseURL ?? "").origin },
      data: "hello",
    });

    expect(response.status()).toBe(415);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({ code: "UNSUPPORTED_MEDIA_TYPE" });
    expect(body).not.toMatch(/\bat \S+:\d+|node_modules|Error:/);
  });

  test("the only request that leaves the origin is PostHog EU; fonts are self-hosted", async ({
    page,
    baseURL,
  }) => {
    const external: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith(baseURL ?? "")) external.push(request.url());
    });

    await page.goto("/");
    await expect(page.getByRole("button", { name: "Deep dive" })).toBeVisible();

    expect(external.filter((url) => /fonts\.(googleapis|gstatic)\.com/.test(url))).toEqual([]);
    // PostHog EU is the single allowed third party (ADR-006); the fixture answers it locally.
    expect(external.filter((url) => !POSTHOG_URL.test(url))).toEqual([]);
  });
});
