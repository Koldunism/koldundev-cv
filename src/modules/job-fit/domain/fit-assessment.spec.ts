import { describe, expect, it } from "vitest";
import {
  type AssessmentDraft,
  assessFit,
  type CitableSection,
  isLiteralQuote,
  normalizeForQuote,
  sectionIndexOf,
} from "./fit-assessment";

const SECTIONS: CitableSection[] = [
  {
    sectionId: "exp-santander",
    label: "§1.2 Santander",
    text: "Developed Santander Argentina’s first public APIs, enabling integration with external partners. Led the transition of legacy monolithic systems to a microservices architecture.",
  },
  {
    sectionId: "exp-ubix",
    label: "§1.1 UBIX",
    text: "Manages a team of 3 developers through technical leadership, task delegation and ongoing mentorship.",
  },
];
const index = sectionIndexOf(SECTIONS);

const draft = (requirements: AssessmentDraft["requirements"], more = false): AssessmentDraft => ({
  isJobDescription: true,
  requirements,
  moreRequirementsThanListed: more,
});

describe("normalizeForQuote", () => {
  it("lowercases, collapses spaces and turns typographic quotes into ASCII", () => {
    expect(normalizeForQuote("  Santander  Argentina’s\n“first”  APIs ")).toBe(
      'santander argentina\'s "first" apis',
    );
  });
});

describe("isLiteralQuote", () => {
  it("accepts a quote contained in the section, ignoring case and spacing (US-02 #1)", () => {
    expect(isLiteralQuote("first  PUBLIC apis", SECTIONS[0]?.text ?? "")).toBe(true);
    expect(isLiteralQuote("Santander Argentina's first public APIs", SECTIONS[0]?.text ?? "")).toBe(
      true,
    );
  });

  it("rejects a paraphrase (US-02 #3)", () => {
    expect(isLiteralQuote("managed 20 engineers", SECTIONS[1]?.text ?? "")).toBe(false);
  });

  it("rejects an empty quote", () => {
    expect(isLiteralQuote("   ", SECTIONS[0]?.text ?? "")).toBe(false);
  });

  it("rejects a quote that is only part of a word (Java is not JavaScript)", () => {
    const text = "Built web applications with Node.js and JavaScript years ago.";
    expect(isLiteralQuote("Java", text)).toBe(false);
    expect(isLiteralQuote("go", text)).toBe(false);
    expect(isLiteralQuote("Node.js", text)).toBe(true);
    expect(isLiteralQuote("JavaScript years", text)).toBe(true);
    expect(isLiteralQuote("JavaScript years ago.", text)).toBe(true);
  });

  it("accepts a whole-word quote even when the same letters also appear inside a word", () => {
    expect(isLiteralQuote("Java", "JavaScript first, then Java.")).toBe(true);
  });
});

describe("assessFit", () => {
  it("keeps valid evidence and adds the section label (US-02 #1)", () => {
    const result = assessFit(
      draft([
        {
          requirement: "Public APIs",
          status: "match",
          evidence: [{ sectionId: "exp-santander", quote: "first public APIs" }],
          note: "",
        },
      ]),
      index,
    );
    expect(result.requirements).toEqual([
      {
        requirement: "Public APIs",
        status: "match",
        evidence: [
          { sectionId: "exp-santander", label: "§1.2 Santander", quote: "first public APIs" },
        ],
      },
    ]);
    expect(result.rejectedEvidence).toBe(0);
    expect(result.summary).toEqual({ total: 1, matched: 1, partial: 0, gap: 0 });
  });

  it("drops evidence from an unknown section and degrades to gap when none is left (US-02 #2)", () => {
    const result = assessFit(
      draft([
        {
          requirement: "Big tech experience",
          status: "match",
          evidence: [{ sectionId: "exp-google", quote: "search" }],
          note: "",
        },
      ]),
      index,
    );
    expect(result.requirements[0]).toEqual({
      requirement: "Big tech experience",
      status: "gap",
      evidence: [],
    });
    expect(result.rejectedEvidence).toBe(1);
    expect(result.summary).toEqual({ total: 1, matched: 0, partial: 0, gap: 1 });
  });

  it("degrades a match to partial when only part of its evidence is literal (US-02 #3)", () => {
    const result = assessFit(
      draft([
        {
          requirement: "Lead a team",
          status: "match",
          evidence: [
            { sectionId: "exp-ubix", quote: "managed 20 engineers" },
            { sectionId: "exp-ubix", quote: "ongoing mentorship" },
          ],
          note: "",
        },
      ]),
      index,
    );
    expect(result.requirements[0]?.status).toBe("partial");
    expect(result.requirements[0]?.evidence).toHaveLength(1);
    expect(result.summary).toEqual({ total: 1, matched: 0, partial: 1, gap: 0 });
  });

  it("keeps the note only on partials, and gaps never carry evidence", () => {
    const result = assessFit(
      draft([
        {
          requirement: "Microservices",
          status: "partial",
          evidence: [{ sectionId: "exp-santander", quote: "microservices architecture" }],
          note: "No greenfield design",
        },
        {
          requirement: "Kubernetes",
          status: "gap",
          evidence: [{ sectionId: "exp-santander", quote: "first public APIs" }],
          note: "Not in the CV",
        },
      ]),
      index,
    );
    expect(result.requirements[0]?.note).toBe("No greenfield design");
    expect(result.requirements[1]).toEqual({
      requirement: "Kubernetes",
      status: "gap",
      evidence: [],
    });
  });

  it("matches section ids and statuses case-insensitively and removes duplicate evidence", () => {
    const result = assessFit(
      draft([
        {
          requirement: "Public APIs",
          status: "MATCH",
          evidence: [
            { sectionId: "EXP-SANTANDER", quote: "first public APIs" },
            { sectionId: "exp-santander", quote: "First public APIs" },
          ],
          note: "",
        },
      ]),
      index,
    );
    expect(result.requirements[0]?.status).toBe("match");
    expect(result.requirements[0]?.evidence).toHaveLength(1);
  });

  it("drops quotes longer than 200 characters and clips long requirements and notes", () => {
    const longQuote = "a".repeat(201);
    const result = assessFit(
      draft([
        {
          requirement: "r".repeat(250),
          status: "partial",
          evidence: [
            { sectionId: "exp-santander", quote: longQuote },
            { sectionId: "exp-santander", quote: "first public APIs" },
          ],
          note: "n".repeat(250),
        },
      ]),
      index,
    );
    const [item] = result.requirements;
    expect(item?.requirement).toHaveLength(200);
    expect(item?.note).toHaveLength(200);
    expect(item?.evidence).toHaveLength(1);
    expect(result.rejectedEvidence).toBe(1);
  });

  it("keeps the first 20 requirements and flags the rest (US-01 #5)", () => {
    const many = Array.from({ length: 35 }, (_, i) => ({
      requirement: `Requirement ${i + 1}`,
      status: "gap",
      evidence: [],
      note: "",
    }));
    const result = assessFit(draft(many), index);
    expect(result.requirements).toHaveLength(20);
    expect(result.truncated).toBe(true);
    expect(result.summary.total).toBe(20);
  });

  it("flags truncation when the model says it listed only the most specific ones", () => {
    const result = assessFit(
      draft([{ requirement: "Go", status: "gap", evidence: [], note: "" }], true),
      index,
    );
    expect(result.truncated).toBe(true);
  });

  it("shows a requirement listed twice only once", () => {
    const result = assessFit(
      draft([
        { requirement: "Go (Golang)", status: "gap", evidence: [], note: "" },
        { requirement: "  go  (golang) ", status: "gap", evidence: [], note: "" },
      ]),
      index,
    );
    expect(result.requirements).toHaveLength(1);
    expect(result.summary.total).toBe(1);
  });

  it("skips blank requirements and treats an unknown status as a gap", () => {
    const result = assessFit(
      draft([
        { requirement: "   ", status: "match", evidence: [], note: "" },
        { requirement: "Rust", status: "maybe", evidence: [], note: "" },
      ]),
      index,
    );
    expect(result.requirements).toEqual([{ requirement: "Rust", status: "gap", evidence: [] }]);
  });
});
