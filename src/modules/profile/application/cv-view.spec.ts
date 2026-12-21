import { describe, expect, it } from "vitest";
import { citableIdsOf } from "../domain/citable-ids";
import { loadCv } from "../infrastructure/load-cv";
import { parseViewParam, toCvView } from "./cv-view";
import { formatPeriod } from "./format-period";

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
    const knownIds = new Set(citableIdsOf(cv));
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
      "certifications",
      "city",
      "documentId",
      "education",
      "emailParts",
      "experience",
      "highlights",
      "impactStats",
      "languages",
      "linkedinUrl",
      "name",
      "role",
      "sectionIds",
      "sections",
      "stack",
      "summary",
      "timezone",
    ]);
  });

  it("passes the document id and city from the content, never a hardcoded offset", () => {
    const view = toCvView(cv, build);
    expect(view.documentId).toBe(cv.documentId);
    expect(view.city).toBe(cv.location.city);
    expect(JSON.stringify(view)).not.toMatch(/UTC[+-]\d/);
  });

  describe("deep view data", () => {
    it("maps every experience with its period, bullets, tech and optional note", () => {
      const view = toCvView(cv, build);
      expect(view.experience.map((e) => e.id)).toEqual(cv.experience.map((e) => e.id));
      for (const [index, item] of view.experience.entries()) {
        const source = cv.experience[index];
        expect(item.period).toBe(formatPeriod(source?.start ?? "", source?.end ?? null));
        expect(item.bullets).toEqual(source?.bullets);
        expect(item.tech).toEqual(source?.tech);
        expect(item.note).toBe(source?.note);
      }
    });

    it("keeps an education that was not completed explicit", () => {
      const view = toCvView(cv, build);
      const utn = view.education.find((e) => e.status === "not-completed");
      expect(utn?.period).toBe("Mar 2020 – Dec 2023");
    });

    it("lists every anchor target once in sectionIds: item ids and the §n section anchors", () => {
      const view = toCvView(cv, build);
      // §1 Experience · §2 Education · §3 Skills · §4 Languages · §5 Certifications only if any.
      const sections = cv.certifications.length > 0 ? 5 : 4;
      const anchors = Array.from({ length: sections }, (_, index) => `s${index + 1}`);
      const expected = [...citableIdsOf(cv), ...anchors];
      expect([...view.sectionIds].sort()).toEqual([...expected].sort());
      expect(new Set(view.sectionIds).size).toBe(view.sectionIds.length);
    });

    it("includes every section an Ask citation can point to, except the shared header", async () => {
      const { toCitationDocuments, PROFILE_SECTION_ID } = await import("./to-citation-documents");
      const view = toCvView(cv, build);
      for (const document of toCitationDocuments(cv)) {
        if (document.sectionId === PROFILE_SECTION_ID) continue;
        expect(view.sectionIds, document.label).toContain(document.sectionId);
      }
    });

    it("keeps every highlight reference resolvable through sectionIds", () => {
      const view = toCvView(cv, build);
      for (const highlight of view.highlights) {
        expect(view.sectionIds).toContain(highlight.href.slice(1));
      }
    });

    it("still carries no literal email in the whole DTO", () => {
      expect(JSON.stringify(toCvView(cv, build))).not.toContain("@");
    });
  });
});
