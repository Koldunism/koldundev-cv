import { describe, expect, it } from "vitest";
import { forbiddenTracked, missingIgnores, personalData } from "./prepublish-check.ts";

describe("forbiddenTracked", () => {
  it("flags env files, local Claude files, source/ and key material, but not .env.example", () => {
    const files = [
      ".env",
      ".env.local",
      ".env.example",
      "CLAUDE.local.md",
      ".claude/settings.local.json",
      ".claude/settings.json",
      "source/cv.pdf",
      "certs/server.pem",
      "src/app/page.tsx",
    ];
    expect(forbiddenTracked(files).map((finding) => finding.detail)).toEqual([
      ".env",
      ".env.local",
      "CLAUDE.local.md",
      ".claude/settings.local.json",
      "source/cv.pdf",
      "certs/server.pem",
    ]);
  });
});

describe("missingIgnores", () => {
  it("passes when every private path is ignored", () => {
    const gitignore =
      "source/\n.env\n.env.*\n!.env.example\nCLAUDE.local.md\n.claude/settings.local.json\n";
    expect(missingIgnores(gitignore)).toEqual([]);
  });

  it("names each missing entry", () => {
    expect(missingIgnores(".env\n").map((finding) => finding.detail)).toEqual([
      "source/",
      ".env.*",
      "CLAUDE.local.md",
      ".claude/settings.local.json",
    ]);
  });
});

describe("personalData", () => {
  it("flags phone-like numbers in any separator style", () => {
    const content = ["call +34 600 000 000", "or 600.000.000", "or 600000000"].join("\n");
    expect(personalData("docs/a.md", content).map((f) => f.detail)).toEqual([
      "docs/a.md:1",
      "docs/a.md:2",
      "docs/a.md:3",
    ]);
  });

  it("does not flag dates, handoff ids or key-like identifiers", () => {
    const content = [
      "Tuesday 2026-12-15 10:00 UTC",
      "Continues-From: docs/handoffs/HANDOFF-20261219-151447.md",
      'const KEY = "phc_test_key_0000000000";',
    ].join("\n");
    expect(personalData("docs/a.md", content)).toEqual([]);
  });

  it("flags personal mailboxes and ignores project or example addresses", () => {
    const content = [
      "me: someone@gmail.com",
      "ci: noreply@anthropic.com",
      "x: user@example.com",
    ].join("\n");
    expect(personalData("docs/a.md", content)).toEqual([
      { check: "personal-email", detail: "docs/a.md:1" },
    ]);
  });

  it("never echoes the matched value", () => {
    const [finding] = personalData("docs/a.md", "reach me at 612345678");
    expect(JSON.stringify(finding)).not.toContain("612345678");
  });
});
