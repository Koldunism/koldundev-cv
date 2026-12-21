import { describe, expect, it } from "vitest";
import { visitorKey } from "./visitor-key";

// Synthetic and obviously fake (the secret scanner must not read a test value as a real key).
const SECRET = "t".repeat(40);
const at = (iso: string) => new Date(iso);

describe("visitorKey", () => {
  it("never contains the IP in clear text", () => {
    const key = visitorKey("ask", "203.0.113.7", SECRET, at("2026-12-21T10:07:30Z"));
    expect(key).not.toContain("203.0.113.7");
    expect(key).toMatch(/^ask:[0-9a-f]{64}:\d+$/);
  });

  it("gives the same key within a window and another one in the next window", () => {
    const a = visitorKey("ask", "203.0.113.7", SECRET, at("2026-12-21T10:01:00Z"));
    const b = visitorKey("ask", "203.0.113.7", SECRET, at("2026-12-21T10:09:59Z"));
    const c = visitorKey("ask", "203.0.113.7", SECRET, at("2026-12-21T10:10:00Z"));
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });

  it("changes the visitor hash when the UTC day changes (daily salt)", () => {
    const hash = (iso: string) => visitorKey("ask", "203.0.113.7", SECRET, at(iso)).split(":")[1];
    expect(hash("2026-12-21T23:59:00Z")).not.toBe(hash("2026-12-22T00:01:00Z"));
  });

  it("hashes a missing IP as 'unknown' (one shared bucket)", () => {
    const now = at("2026-12-21T10:00:00Z");
    expect(visitorKey("ask", null, SECRET, now)).toBe(visitorKey("ask", "unknown", SECRET, now));
  });

  it("separates features and secrets", () => {
    const now = at("2026-12-21T10:00:00Z");
    expect(visitorKey("job_fit", "203.0.113.7", SECRET, now)).toMatch(/^job_fit:/);
    expect(visitorKey("ask", "203.0.113.7", `${SECRET}x`, now)).not.toBe(
      visitorKey("ask", "203.0.113.7", SECRET, now),
    );
  });
});
