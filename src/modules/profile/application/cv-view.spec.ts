import { describe, expect, it } from "vitest";
import { loadCv } from "../infrastructure/load-cv";
import { parseViewParam, toCvView } from "./cv-view";

describe("parseViewParam", () => {
  it.each([
    ["summary", "summary"],
    ["deep", "deep"],
    [undefined, "summary"],
    ["foo", "summary"],
    ["", "summary"],
    ["DEEP", "summary"],
    [[], "summary"],
    [["deep", "x"], "deep"],
    [["x", "deep"], "summary"],
  ] as const)("parseViewParam(%j) → %s", (input, expected) => {
    expect(parseViewParam(input as string | string[] | undefined)).toBe(expected);
  });
});

describe("toCvView", () => {
  const cv = loadCv();
  const build = { figure: "34h", caption: "Built in 34h, AI-first" };

  it("never contains the literal email: it crosses as parts for A-03", () => {
    const view = toCvView(cv, build);
    expect(JSON.stringify(view)).not.toContain("@");
    expect(view.emailParts).toEqual({
      user: cv.contact.email.slice(0, cv.contact.email.lastIndexOf("@")),
      domain: cv.contact.email.slice(cv.contact.email.lastIndexOf("@") + 1),
    });
  });

  it("is plain JSON: survives a serialization round trip unchanged", () => {
    const view = toCvView(cv, build);
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
  });

  it("numbers the 3 highlights [1]..[3] and links each to an existing section id", () => {
    const view = toCvView(cv, build);
    const knownIds = new Set(
      [cv.experience, cv.education, cv.skills, cv.certifications].flat().map((item) => item.id),
    );
    expect(view.highlights.map((h) => h.n)).toEqual([1, 2, 3]);
    for (const [index, highlight] of view.highlights.entries()) {
      expect(highlight.text).toBe(cv.highlights[index]?.text);
      expect(highlight.href).toBe(`#${cv.highlights[index]?.sectionId}`);
      expect(knownIds.has(highlight.href.slice(1) as never)).toBe(true);
    }
  });

  it("resolves the build-hours stat from the build figure, in place", () => {
    const view = toCvView(cv, build);
    expect(view.impactStats).toHaveLength(4);
    expect(view.impactStats.at(-1)).toEqual({
      id: "stat-build",
      figure: "34h",
      caption: "Built in 34h, AI-first",
    });
  });

  it("drops the build-hours stat when there is no build figure: 3 stats, no invented number", () => {
    const view = toCvView(cv, null);
    expect(view.impactStats.map((s) => s.id)).toEqual([
      "stat-years",
      "stat-team",
      "stat-first-apis",
    ]);
  });

  it("exposes only the fields the summary view renders", () => {
    expect(Object.keys(toCvView(cv, build)).sort()).toEqual([
      "availability",
      "emailParts",
      "highlights",
      "impactStats",
      "linkedinUrl",
      "name",
      "role",
      "stack",
      "summary",
    ]);
  });
});
