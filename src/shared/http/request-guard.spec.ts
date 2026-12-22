import { describe, expect, it } from "vitest";
import { allowedOriginFromEnv, assertSameOriginJsonPost, clientIp } from "./request-guard";

const SITE = "https://cv.example.com";
const opts = { maxBytes: 32 * 1024, allowedOrigin: SITE };

function post(init: { origin?: string | null; type?: string | null; body?: BodyInit | null } = {}) {
  const headers = new Headers();
  const origin = init.origin === undefined ? SITE : init.origin;
  if (origin !== null) headers.set("origin", origin);
  const type = init.type === undefined ? "application/json" : init.type;
  if (type !== null) headers.set("content-type", type);
  return new Request(`${SITE}/api/ask`, {
    method: "POST",
    headers,
    body: init.body === undefined ? JSON.stringify({ q: "hi" }) : init.body,
  });
}

async function failure(request: Request) {
  const result = await assertSameOriginJsonPost(request, opts);
  if (result.ok) throw new Error("expected the guard to reject");
  return {
    status: result.response.status,
    body: await result.response.text(),
    response: result.response,
  };
}

describe("assertSameOriginJsonPost", () => {
  it("accepts a same-origin JSON POST and returns the parsed body", async () => {
    expect(await assertSameOriginJsonPost(post(), opts)).toEqual({ ok: true, body: { q: "hi" } });
  });

  it("accepts a content type with parameters", async () => {
    const result = await assertSameOriginJsonPost(
      post({ type: "application/json; charset=utf-8" }),
      opts,
    );
    expect(result.ok).toBe(true);
  });

  it("rejects a GET with 405 and an Allow header", async () => {
    const { status, response } = await failure(new Request(`${SITE}/api/ask`, { method: "GET" }));
    expect(status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });

  it("rejects another origin with 403 FORBIDDEN_ORIGIN", async () => {
    const { status, body } = await failure(post({ origin: "https://evil.example" }));
    expect(status).toBe(403);
    expect(JSON.parse(body)).toEqual({ code: "FORBIDDEN_ORIGIN" });
  });

  it("rejects a missing Origin with 403 (absent is not allowed)", async () => {
    expect((await failure(post({ origin: null }))).status).toBe(403);
  });

  it("does not accept a look-alike origin (suffix or different port)", async () => {
    expect((await failure(post({ origin: `${SITE}.evil.example` }))).status).toBe(403);
    expect((await failure(post({ origin: "https://cv.example.com:8443" }))).status).toBe(403);
  });

  it("rejects text/plain and a missing content type with 415", async () => {
    expect((await failure(post({ type: "text/plain" }))).status).toBe(415);
    expect((await failure(post({ type: null, body: "{}" }))).status).toBe(415);
  });

  it("rejects a 33 KB body with 413 without trusting Content-Length", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`{"q":"${"a".repeat(33 * 1024)}"}`));
        controller.close();
      },
    });
    const request = new Request(`${SITE}/api/ask`, {
      method: "POST",
      headers: { origin: SITE, "content-type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit);
    expect(request.headers.get("content-length")).toBeNull();
    expect((await failure(request)).status).toBe(413);
  });

  it("rejects broken JSON and an empty body with 400 VALIDATION_ERROR", async () => {
    for (const body of ["{not json", ""]) {
      const { status, body: text } = await failure(post({ body }));
      expect(status).toBe(400);
      expect(JSON.parse(text)).toEqual({ code: "VALIDATION_ERROR" });
    }
  });

  it("never leaks internals in an error body", async () => {
    for (const request of [
      post({ origin: "https://evil.example" }),
      post({ type: "text/plain" }),
      post({ body: "{x" }),
    ]) {
      expect((await failure(request)).body).not.toMatch(/at |\/src\/|node_modules|Error:|stack/);
    }
  });
});

describe("allowedOriginFromEnv", () => {
  it("uses SITE_URL in production and normalizes it to an origin", () => {
    expect(allowedOriginFromEnv({ SITE_URL: "https://cv.example.com/" })).toBe(SITE);
  });

  it("uses VERCEL_URL on a Vercel preview", () => {
    expect(
      allowedOriginFromEnv({
        VERCEL_ENV: "preview",
        VERCEL_URL: "cv-git-x.vercel.app",
        SITE_URL: SITE,
      }),
    ).toBe("https://cv-git-x.vercel.app");
  });

  it("fails closed (null) when nothing is configured or the value is not a URL", () => {
    expect(allowedOriginFromEnv({})).toBeNull();
    expect(allowedOriginFromEnv({ SITE_URL: "not a url" })).toBeNull();
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for address, or null", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" }))).toBe(
      "203.0.113.7",
    );
    expect(clientIp(new Headers())).toBeNull();
  });
});
