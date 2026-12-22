import { describe, expect, it } from "vitest";
import {
  JOB_DESCRIPTION_MAX_CHARS,
  JobFitRequestSchema,
  JobFitResponseSchema,
  jobDescriptionLength,
  validateJobDescription,
} from "./job-fit";

/** `length` characters that survive `trim` (the last one is never a space). */
const jd = (length: number) =>
  `${"Senior engineer. ".repeat(Math.ceil(length / 17)).slice(0, length - 1)}x`;

const okResponse = {
  requirements: [
    {
      requirement: "Node.js",
      status: "match",
      evidence: [
        { sectionId: "exp-santander", label: "§1.2 Santander", quote: "first public APIs" },
      ],
    },
    { requirement: "Kubernetes", status: "gap", evidence: [] },
  ],
  summary: { total: 2, matched: 1, partial: 0, gap: 1 },
  truncated: false,
  latencyMs: 1200,
};

describe("JobFitRequestSchema", () => {
  it("accepts 200 to 6000 characters after trimming", () => {
    expect(JobFitRequestSchema.safeParse({ jobDescription: jd(200) }).success).toBe(true);
    expect(JobFitRequestSchema.safeParse({ jobDescription: `  ${jd(6000)}  ` }).success).toBe(true);
  });

  it("rejects 199 and 6001 characters", () => {
    expect(JobFitRequestSchema.safeParse({ jobDescription: jd(199) }).success).toBe(false);
    expect(JobFitRequestSchema.safeParse({ jobDescription: jd(6001) }).success).toBe(false);
  });

  it("normalizes tabs and Windows line breaks instead of rejecting them", () => {
    const parsed = JobFitRequestSchema.parse({ jobDescription: `${jd(200)}\r\n\tRequirements` });
    expect(parsed.jobDescription).toContain("\n Requirements");
    expect(parsed.jobDescription).not.toMatch(/[\r\t]/);
  });

  it("rejects invisible characters and unknown properties", () => {
    expect(JobFitRequestSchema.safeParse({ jobDescription: `${jd(200)}\u200b` }).success).toBe(
      false,
    );
    expect(JobFitRequestSchema.safeParse({ jobDescription: jd(300), extra: 1 }).success).toBe(
      false,
    );
  });
});

describe("JobFitResponseSchema", () => {
  it("accepts a consistent response", () => {
    expect(JobFitResponseSchema.safeParse(okResponse).success).toBe(true);
  });

  it("rejects a summary that does not add up", () => {
    const wrong = { ...okResponse, summary: { total: 2, matched: 2, partial: 0, gap: 1 } };
    expect(JobFitResponseSchema.safeParse(wrong).success).toBe(false);
  });

  it("rejects a gap with evidence and a match without it", () => {
    const [match, gap] = okResponse.requirements;
    const gapWithEvidence = {
      ...okResponse,
      requirements: [match, { ...gap, evidence: match?.evidence }],
    };
    const matchWithout = { ...okResponse, requirements: [{ ...match, evidence: [] }, gap] };
    expect(JobFitResponseSchema.safeParse(gapWithEvidence).success).toBe(false);
    expect(JobFitResponseSchema.safeParse(matchWithout).success).toBe(false);
  });
});

describe("validateJobDescription (client copy, user-flows §F3)", () => {
  it("asks for more text below 200 characters", () => {
    expect(validateJobDescription(jd(150))).toEqual({
      ok: false,
      message: "That looks too short to be a job description (min 200 characters).",
    });
  });

  it("asks to trim above the maximum", () => {
    expect(validateJobDescription(jd(JOB_DESCRIPTION_MAX_CHARS + 1))).toEqual({
      ok: false,
      message: "Please trim it to 6,000 characters (requirements section is enough).",
    });
  });

  it("accepts a valid length, measured after trimming", () => {
    expect(validateJobDescription(`   ${jd(200)}   `)).toEqual({ ok: true });
    expect(validateJobDescription(`   ${jd(150)}${" ".repeat(60)}`).ok).toBe(false);
  });
});

describe("jobDescriptionLength", () => {
  it("counts what the server counts: trimmed, with CRLF as one character", () => {
    expect(jobDescriptionLength("  a\r\nb\t  ")).toBe(3);
  });
});
