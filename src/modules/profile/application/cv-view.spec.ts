import { describe, expect, it } from "vitest";
import { citableIdsOf } from "../domain/citable-ids";
import { loadCv } from "../infrastructure/load-cv";
import { PAGE_ANCHORS } from "./cv-sections";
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
  const build = { figure: "19h", caption: "Built in 19h over 2 working days, AI-first" };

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

  it("resolves the build-hours stat in place and links it to How this was built", () => {
    const view = toCvView(cv, build);
    expect(view.impactStats).toHaveLength(4);
    expect(view.impactStats.at(-1)).toEqual({
      id: "stat-build",
      figure: "19h",
      caption: "Built in 19h over 2 working days, AI-first",
      href: "/how-this-was-built",
    });
    expect(view.impactStats.slice(0, -1).every((stat) => stat.href === undefined)).toBe(true);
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
      "anchors",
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

    it("lists every deep-view anchor once: item ids and the §n section anchors", () => {
      const view = toCvView(cv, build);
      // §1 Experience · §2 Education · §3 Skills · §4 Languages · §5 Certifications only if any.
      const sections = cv.certifications.length > 0 ? 5 : 4;
      const sectionAnchors = Array.from({ length: sections }, (_, index) => `s${index + 1}`);
      const expected = [...citableIdsOf(cv), ...sectionAnchors];
      const deep = view.anchors.filter((anchor) => anchor.view === "deep").map((a) => a.id);
      expect([...deep].sort()).toEqual([...expected].sort());
      const ids = view.anchors.map((anchor) => anchor.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("places the header and DocMeta in both views and the key figures in the summary (#98)", () => {
      const view = toCvView(cv, build);
      const placed = view.anchors.filter((anchor) => anchor.view !== "deep");
      expect(placed).toEqual([
        { id: PAGE_ANCHORS.profile, view: "both" },
        { id: PAGE_ANCHORS.availability, view: "both" },
        { id: PAGE_ANCHORS.keyFigures, view: "summary" },
      ]);
    });

    it("gives every section an Ask citation can point to an anchor, the profile included", async () => {
      const { toCitationDocuments } = await import("./to-citation-documents");
      const ids = toCvView(cv, build).anchors.map((anchor) => anchor.id);
      for (const document of toCitationDocuments(cv)) {
        expect(ids, document.label).toContain(document.sectionId);
      }
    });

    it("keeps every highlight reference resolvable to a deep-view anchor", () => {
      const view = toCvView(cv, build);
      for (const highlight of view.highlights) {
        expect(view.anchors).toContainEqual({ id: highlight.href.slice(1), view: "deep" });
      }
    });

    it("still carries no literal email in the whole DTO", () => {
      expect(JSON.stringify(toCvView(cv, build))).not.toContain("@");
    });
  });
});
