import { createHash } from "node:crypto";

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
const DATA_TYPE = /\btype=["']?application\/(?:ld\+)?json/i;
const HASH = /^sha256-[A-Za-z0-9+/]{43}=$/;

/** CSP hashes (sha256) of the executable inline scripts of a prerendered page, sorted, unique. */
export function hashInlineScripts(html: string): string[] {
  const hashes = new Set<string>();
  for (const [, attributes = "", body = ""] of html.matchAll(INLINE_SCRIPT)) {
    if (DATA_TYPE.test(attributes)) continue; // data blocks never execute
    hashes.add(`sha256-${createHash("sha256").update(body).digest("base64")}`);
  }
  return [...hashes].sort();
}

/** Adds the hashes to the `script-src` directive. Throws rather than weaken or skip the policy. */
export function withScriptHashes(csp: string, hashes: string[]): string {
  for (const hash of hashes) {
    if (!HASH.test(hash)) throw new Error(`Refusing to write a malformed CSP hash: ${hash}`);
  }
  const directives = csp.split(";").map((part) => part.trim());
  const index = directives.findIndex((part) => part.startsWith("script-src"));
  const current = directives[index];
  if (index === -1 || current === undefined) throw new Error("The CSP has no script-src directive");
  if (current.includes("'unsafe-inline'")) {
    throw new Error("script-src already allows 'unsafe-inline': hashes would be ignored");
  }
  directives[index] = [current, ...hashes.map((hash) => `'${hash}'`)].join(" ");
  return directives.join("; ");
}

type Manifest = { headers: { source: string; headers: { key: string; value: string }[] }[] };

/** Returns a copy of `.next/routes-manifest.json` whose CSP headers carry the hashes. */
export function withHashesInManifest<T extends Manifest>(manifest: T, hashes: string[]): T {
  let patched = 0;
  const headers = manifest.headers.map((rule) => ({
    ...rule,
    headers: rule.headers.map((header) => {
      if (header.key !== "Content-Security-Policy") return header;
      // The test-only route's policy already allows inline scripts: hashes would be ignored.
      if (
        header.value.includes("'unsafe-inline'") &&
        /script-src[^;]*'unsafe-inline'/.test(header.value)
      ) {
        return header;
      }
      patched += 1;
      return { ...header, value: withScriptHashes(header.value, hashes) };
    }),
  }));
  if (patched === 0) throw new Error("No Content-Security-Policy header found in the manifest");
  return { ...manifest, headers };
}
