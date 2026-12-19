import { describe, expect, it } from "vitest";
import { buildSecurityHeaders, posthogHostsFrom } from "./security-headers";

const byKey = (headers: { key: string; value: string }[]) =>
  Object.fromEntries(headers.map((h) => [h.key, h.value]));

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

const production = { posthogHost: "https://eu.i.posthog.com", isDev: false };

describe("posthogHostsFrom", () => {
  it("derives the ingestion and the assets host of an EU or US project", () => {
    expect(posthogHostsFrom("https://eu.i.posthog.com")).toEqual([
      "https://eu.i.posthog.com",
      "https://eu-assets.i.posthog.com",
    ]);
    expect(posthogHostsFrom("https://us.i.posthog.com/")).toEqual([
      "https://us.i.posthog.com",
      "https://us-assets.i.posthog.com",
    ]);
  });

  it("returns nothing when PostHog is not configured or the value is not an https URL", () => {
    expect(posthogHostsFrom(undefined)).toEqual([]);
    expect(posthogHostsFrom("")).toEqual([]);
    expect(posthogHostsFrom("http://eu.i.posthog.com")).toEqual([]);
    expect(posthogHostsFrom("javascript:alert(1)")).toEqual([]);
    expect(posthogHostsFrom("https://evil.example")).toEqual([]);
  });
});

describe("buildSecurityHeaders", () => {
  const headers = byKey(buildSecurityHeaders(production));
  const csp = directives(headers["Content-Security-Policy"] ?? "");

  it("has every directive of the story", () => {
    expect(csp["default-src"]).toEqual(["'self'"]);
    expect(csp["script-src"]).toEqual(["'self'"]);
    expect(csp["img-src"]).toEqual(["'self'", "data:"]);
    expect(csp["font-src"]).toEqual(["'self'"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["base-uri"]).toEqual(["'self'"]);
    expect(csp["form-action"]).toEqual(["'self'"]);
  });

  it("never allows eval or inline scripts in production", () => {
    expect(csp["script-src"]).not.toContain("'unsafe-eval'");
    expect(csp["script-src"]).not.toContain("'unsafe-inline'");
    expect(headers["Content-Security-Policy"]).not.toContain("unsafe-eval");
  });

  it("limits inline to styles only", () => {
    expect(csp["style-src"]).toEqual(["'self'", "'unsafe-inline'"]);
  });

  it("allows only the PostHog hosts as external connections", () => {
    expect(csp["connect-src"]).toEqual([
      "'self'",
      "https://eu.i.posthog.com",
      "https://eu-assets.i.posthog.com",
    ]);
    const external = Object.values(csp)
      .flat()
      .filter((value) => value.startsWith("https://"));
    expect(new Set(external)).toEqual(
      new Set(["https://eu.i.posthog.com", "https://eu-assets.i.posthog.com"]),
    );
  });

  it("allows no external host at all when PostHog is not configured", () => {
    const bare = directives(
      byKey(buildSecurityHeaders({ posthogHost: undefined, isDev: false }))[
        "Content-Security-Policy"
      ] ?? "",
    );
    expect(bare["connect-src"]).toEqual(["'self'"]);
  });

  it("can allow inline scripts for the test-only route, and nowhere else by default", () => {
    const relaxed = directives(
      byKey(buildSecurityHeaders({ ...production, allowInlineScripts: true }))[
        "Content-Security-Policy"
      ] ?? "",
    );
    expect(relaxed["script-src"]).toEqual(["'self'", "'unsafe-inline'"]);
    expect(csp["script-src"]).not.toContain("'unsafe-inline'");
  });

  it("allows eval only in development (React needs it for debugging)", () => {
    const dev = directives(
      byKey(buildSecurityHeaders({ ...production, isDev: true }))["Content-Security-Policy"] ?? "",
    );
    expect(dev["script-src"]).toContain("'unsafe-eval'");
  });

  it("sets the other four headers with their exact values", () => {
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
  });
});
