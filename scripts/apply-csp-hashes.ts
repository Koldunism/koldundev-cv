/**
 * Runs after `next build`. Next prerenders inline scripts (the RSC payload and the bootstrap)
 * whose content changes with every build, so a static CSP cannot name them. This hashes the ones
 * in the generated HTML and writes the hashes into the CSP that `routes-manifest.json` serves,
 * which keeps `script-src` free of `'unsafe-inline'` while the pages stay static.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hashInlineScripts, withHashesInManifest } from "./csp-hashes.ts";

const NEXT_DIR = ".next";

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return path.endsWith(".html") ? [path] : [];
  });
}

const files = htmlFiles(join(NEXT_DIR, "server", "app"));
if (files.length === 0) throw new Error("No prerendered HTML found: did `next build` run?");

const hashes = [
  ...new Set(files.flatMap((file) => hashInlineScripts(readFileSync(file, "utf8")))),
].sort();
if (hashes.length === 0) throw new Error("No inline scripts found in the prerendered HTML");

const manifestPath = join(NEXT_DIR, "routes-manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
writeFileSync(manifestPath, JSON.stringify(withHashesInManifest(manifest, hashes)));

console.log(`CSP: ${hashes.length} inline script hashes from ${files.length} prerendered pages`);
