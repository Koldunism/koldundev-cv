import {
  type Evidence,
  FIT_STATUSES,
  type FitStatus,
  type FitSummary,
  MAX_REQUIREMENTS,
  NOTE_MAX_CHARS,
  QUOTE_MAX_CHARS,
  REQUIREMENT_MAX_CHARS,
  type RequirementFit,
} from "@/shared/contracts/job-fit";

/** A CV section Job Fit may cite: its page anchor, chip label and full text. */
export type CitableSection = { sectionId: string; label: string; text: string };
export type SectionIndex = ReadonlyMap<string, CitableSection>;

/** What the model returned, before any check: plain strings, nothing trusted yet. */
export type AssessmentDraft = {
  isJobDescription: boolean;
  requirements: ReadonlyArray<{
    requirement: string;
    status: string;
    evidence: ReadonlyArray<{ sectionId: string; quote: string }>;
    note: string;
  }>;
  moreRequirementsThanListed: boolean;
};

export type FitAssessment = {
  requirements: RequirementFit[];
  summary: FitSummary;
  truncated: boolean;
  /** Evidence dropped by the literal check: the CI gate wants 0 before degradation (US-02 #4). */
  rejectedEvidence: number;
};

export function sectionIndexOf(sections: readonly CitableSection[]): SectionIndex {
  return new Map(sections.map((section) => [section.sectionId, section]));
}

/** Lowercase, typographic quotes as ASCII, whitespace collapsed (US-02 §2). */
export function normalizeForQuote(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201a\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** Literal and on word boundaries: "Java" inside "JavaScript" is not evidence of Java. */
export function isLiteralQuote(quote: string, sectionText: string): boolean {
  const needle = normalizeForQuote(quote);
  if (needle.length === 0) return false;
  const haystack = normalizeForQuote(sectionText);
  const opensOnWord = WORD_CHAR.test(needle.at(0) ?? "");
  const closesOnWord = WORD_CHAR.test(needle.at(-1) ?? "");
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) {
    const before = haystack.at(at - 1) ?? "";
    const after = haystack.at(at + needle.length) ?? "";
    const startsClean = !opensOnWord || at === 0 || !WORD_CHAR.test(before);
    const endsClean = !closesOnWord || !WORD_CHAR.test(after);
    if (startsClean && endsClean) return true;
  }
  return false;
}

function clip(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) : text;
}

function statusOf(raw: string): FitStatus {
  const lower = raw.trim().toLowerCase();
  return (FIT_STATUSES as readonly string[]).includes(lower) ? (lower as FitStatus) : "gap";
}

/** The model's evidence that survives the checks: known section, literal, short, not repeated. */
function validEvidence(
  raw: AssessmentDraft["requirements"][number]["evidence"],
  sections: SectionIndex,
): { kept: Evidence[]; rejected: number } {
  const kept: Evidence[] = [];
  const seen = new Set<string>();
  let rejected = 0;
  for (const item of raw) {
    const section = sections.get(item.sectionId.trim().toLowerCase());
    const quote = item.quote.trim();
    if (!section || quote.length > QUOTE_MAX_CHARS || !isLiteralQuote(quote, section.text)) {
      rejected += 1;
      continue;
    }
    const key = `${section.sectionId}|${normalizeForQuote(quote)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push({ sectionId: section.sectionId, label: section.label, quote });
  }
  return { kept, rejected };
}

/**
 * Turns the model's draft into what the visitor sees (US-02): every evidence must be a literal
 * quote of a real section; a requirement that loses evidence is degraded (match → partial while
 * some is left, → gap when none is), gaps never carry evidence and the summary is recounted.
 * Pure and deterministic.
 */
export function assessFit(draft: AssessmentDraft, sections: SectionIndex): FitAssessment {
  // Blank requirements are skipped and repeated ones shown once (the text is the row's key).
  const seen = new Set<string>();
  const listed = draft.requirements.filter((item) => {
    const key = normalizeForQuote(item.requirement);
    if (key.length === 0 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  let rejectedEvidence = 0;

  const requirements = listed.slice(0, MAX_REQUIREMENTS).map((item): RequirementFit => {
    const requirement = clip(item.requirement.trim(), REQUIREMENT_MAX_CHARS);
    const claimed = statusOf(item.status);
    if (claimed === "gap") return { requirement, status: "gap", evidence: [] };

    const { kept, rejected } = validEvidence(item.evidence, sections);
    rejectedEvidence += rejected;
    if (kept.length === 0) return { requirement, status: "gap", evidence: [] };

    const status: FitStatus = claimed === "match" && rejected === 0 ? "match" : "partial";
    const note = clip(item.note.trim(), NOTE_MAX_CHARS);
    return status === "partial" && note.length > 0
      ? { requirement, status, evidence: kept, note }
      : { requirement, status, evidence: kept };
  });

  const count = (status: FitStatus) => requirements.filter((item) => item.status === status).length;
  return {
    requirements,
    summary: {
      total: requirements.length,
      matched: count("match"),
      partial: count("partial"),
      gap: count("gap"),
    },
    truncated: draft.moreRequirementsThanListed || listed.length > MAX_REQUIREMENTS,
    rejectedEvidence,
  };
}
