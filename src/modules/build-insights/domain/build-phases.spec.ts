import { describe, expect, it } from "vitest";
import { isLinkable, MAX_DOCS_PER_PHASE, PHASES } from "./build-phases";

describe("PHASES", () => {
  it("lists the 7 phases of the suite in order", () => {
    expect(PHASES.map((phase) => `${phase.n} ${phase.name}`)).toEqual([
      "01 Discovery",
      "02 Product",
      "03 UX",
      "04 Architecture",
      "05 Implementation",
      "06 Quality & Security",
      "07 Ops",
    ]);
  });

  it("links only whitelisted documents, at most 3 per phase", () => {
    for (const phase of PHASES) {
      expect(phase.docs.length).toBeLessThanOrEqual(MAX_DOCS_PER_PHASE);
      for (const doc of phase.docs) expect(isLinkable(doc.path), doc.path).toBe(true);
    }
  });

  it("gives every phase at least one skill, and phase 06 the CI metrics as evidence", () => {
    for (const phase of PHASES) expect(phase.skills.length).toBeGreaterThan(0);
    expect(PHASES.find((phase) => phase.n === "06")?.evidence).toBe("ci-metrics");
  });
});

describe("isLinkable", () => {
  it.each([
    "docs/01-discovery/PRD.md",
    "docs/02-ux/explorations/visual-directions.html",
    "docs/03-architecture/adrs/",
    "docs/03-architecture/adrs/ADR-001-profile-and-hosting.md",
    "docs/04-specs/tasks/",
    "docs/05-release/publish-checklist.md",
  ])("accepts %s", (path) => {
    expect(isLinkable(path)).toBe(true);
  });

  it.each([
    "source/Resume 2026.pdf",
    "docs/01-discovery/source/notes.md",
    ".env.local",
    "docs/04-specs/.env",
    ".claude/settings.local.json",
    "docs/01-discovery/../../.env",
    "src/modules/profile/content/cv.ts",
    "docs/HANDOFF.md",
  ])("rejects %s", (path) => {
    expect(isLinkable(path)).toBe(false);
  });
});
