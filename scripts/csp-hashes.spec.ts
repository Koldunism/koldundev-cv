import { describe, expect, it } from "vitest";
import { hashInlineScripts, withHashesInManifest, withScriptHashes } from "./csp-hashes.ts";

// sha256 of "a" and "b", base64.
const HASH_A = "sha256-ypeBEsobvcr6wjGzmiPcTaeG7/gUfE5yuYB3ha/uSLs=";
const HASH_B = "sha256-PiPoFgA5WUoziU9lZOGxNIu9egCI1CxKy3PurtWcAJ0=";

describe("hashInlineScripts", () => {
  it("hashes every executable inline script and ignores external ones", () => {
    const html = `<html><script src="/a.js"></script><script>a</script><script id="x">b</script></html>`;
    expect(hashInlineScripts(html)).toEqual([HASH_A, HASH_B].sort());
  });

  it("ignores data blocks that never execute", () => {
    const html = `<script type="application/json">{"a":1}</script><script type="application/ld+json">{}</script><script>a</script>`;
    expect(hashInlineScripts(html)).toEqual([HASH_A]);
  });

  it("hashes the exact bytes between the tags, whitespace included", () => {
    expect(hashInlineScripts("<script> a </script>")).not.toEqual([HASH_A]);
  });

  it("returns each hash once", () => {
    expect(hashInlineScripts("<script>a</script><script>a</script>")).toEqual([HASH_A]);
  });
});

describe("withScriptHashes", () => {
  const csp = "default-src 'self'; script-src 'self'; style-src 'self'";

  it("adds the hashes, quoted, to script-src only", () => {
    expect(withScriptHashes(csp, [HASH_A])).toBe(
      `default-src 'self'; script-src 'self' '${HASH_A}'; style-src 'self'`,
    );
  });

  it("refuses a policy without script-src and an unsafe-inline script-src", () => {
    expect(() => withScriptHashes("default-src 'self'", [HASH_A])).toThrow(/script-src/);
    expect(() => withScriptHashes("script-src 'self' 'unsafe-inline'", [HASH_A])).toThrow(
      /unsafe-inline/,
    );
  });

  it("refuses a malformed hash instead of writing it into a header", () => {
    expect(() => withScriptHashes(csp, ["x'; script-src *"])).toThrow(/hash/i);
  });
});

describe("withHashesInManifest", () => {
  it("patches the CSP of every header rule and leaves the rest alone", () => {
    const manifest = {
      version: 3,
      headers: [
        {
          source: "/(.*)",
          headers: [
            { key: "Content-Security-Policy", value: "script-src 'self'" },
            { key: "X-Content-Type-Options", value: "nosniff" },
          ],
        },
      ],
    };
    const patched = withHashesInManifest(manifest, [HASH_A]);
    expect(patched.headers[0]?.headers).toEqual([
      { key: "Content-Security-Policy", value: `script-src 'self' '${HASH_A}'` },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ]);
    expect(manifest.headers[0]?.headers[0]?.value).toBe("script-src 'self'");
  });

  it("leaves the test-only policy that already allows inline scripts untouched", () => {
    const relaxed = "script-src 'self' 'unsafe-inline'";
    const manifest = {
      headers: [
        { source: "/e2e-boom", headers: [{ key: "Content-Security-Policy", value: relaxed }] },
        {
          source: "/(.*)",
          headers: [{ key: "Content-Security-Policy", value: "script-src 'self'" }],
        },
      ],
    };
    const patched = withHashesInManifest(manifest, [HASH_A]);
    expect(patched.headers[0]?.headers[0]?.value).toBe(relaxed);
    expect(patched.headers[1]?.headers[0]?.value).toBe(`script-src 'self' '${HASH_A}'`);
  });

  it("fails when the manifest has no CSP to patch", () => {
    expect(() => withHashesInManifest({ headers: [] }, [HASH_A])).toThrow(
      /Content-Security-Policy/,
    );
  });
});
