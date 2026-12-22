import { z } from "zod";
import { DOMAIN_ERROR_CODES } from "../errors/domain-errors";
import { FORBIDDEN_CHARS } from "./ask";

export const JOB_DESCRIPTION_MIN_CHARS = 200;
export const JOB_DESCRIPTION_MAX_CHARS = 6000;
export const MAX_REQUIREMENTS = 20;
export const REQUIREMENT_MAX_CHARS = 200;
export const QUOTE_MAX_CHARS = 200;
export const NOTE_MAX_CHARS = 200;

/** Tabs and Windows line breaks are ordinary in pasted job descriptions: normalized, not rejected. */
function normalizeWhitespace(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/\t/g, " ");
}

const JobDescriptionSchema = z
  .string()
  .transform(normalizeWhitespace)
  .pipe(
    z
      .string()
      .trim()
      .min(JOB_DESCRIPTION_MIN_CHARS)
      .max(JOB_DESCRIPTION_MAX_CHARS)
      .refine(
        (text) => !FORBIDDEN_CHARS.test(text),
        "Control or invisible characters are not allowed",
      ),
  );

/** `POST /api/job-fit` body (system-design §3). The text is never stored or logged. */
export const JobFitRequestSchema = z.strictObject({ jobDescription: JobDescriptionSchema });
export type JobFitRequest = z.infer<typeof JobFitRequestSchema>;

export const FIT_STATUSES = ["match", "partial", "gap"] as const;
export type FitStatus = (typeof FIT_STATUSES)[number];

/** A literal quote of one CV section, validated on the server (US-02). */
export const EvidenceSchema = z.strictObject({
  sectionId: z.string().min(1),
  /** Chip text, numbered like the deep view (e.g. "§1.2 Santander"). */
  label: z.string().min(1),
  quote: z.string().min(1).max(QUOTE_MAX_CHARS),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const RequirementFitSchema = z.strictObject({
  requirement: z.string().min(1).max(REQUIREMENT_MAX_CHARS),
  status: z.enum(FIT_STATUSES),
  evidence: z.array(EvidenceSchema),
  /** Partial only: what the CV does not show. */
  note: z.string().min(1).max(NOTE_MAX_CHARS).optional(),
});
export type RequirementFit = z.infer<typeof RequirementFitSchema>;

export const FitSummarySchema = z.strictObject({
  total: z.number().int().nonnegative(),
  matched: z.number().int().nonnegative(),
  partial: z.number().int().nonnegative(),
  gap: z.number().int().nonnegative(),
});
export type FitSummary = z.infer<typeof FitSummarySchema>;

export const JobFitResponseSchema = z
  .strictObject({
    requirements: z.array(RequirementFitSchema).min(1).max(MAX_REQUIREMENTS),
    summary: FitSummarySchema,
    /** The description listed more requirements than the 20 shown. */
    truncated: z.boolean(),
    latencyMs: z.number().int().nonnegative(),
  })
  .refine(
    ({ requirements, summary }) =>
      summary.total === requirements.length &&
      summary.matched + summary.partial + summary.gap === summary.total &&
      FIT_STATUSES.every(
        (status) =>
          requirements.filter((item) => item.status === status).length ===
          { match: summary.matched, partial: summary.partial, gap: summary.gap }[status],
      ),
    "The summary must count the requirements by status",
  )
  .refine(
    ({ requirements }) =>
      requirements.every((item) =>
        item.status === "gap" ? item.evidence.length === 0 : item.evidence.length > 0,
      ),
    "Gaps have no evidence; matches and partials have at least one",
  );
export type JobFitResponse = z.infer<typeof JobFitResponseSchema>;

/** Body of every non-200 answer of `/api/job-fit`. */
export const JobFitErrorSchema = z.strictObject({
  code: z.enum(DOMAIN_ERROR_CODES),
  retryAfterSec: z.number().int().positive().optional(),
});
export type JobFitError = z.infer<typeof JobFitErrorSchema>;

export type LengthCheck = { ok: true } | { ok: false; message: string };

/** The length the server checks: line endings and tabs normalized, then trimmed. */
export function jobDescriptionLength(text: string): number {
  return normalizeWhitespace(text).trim().length;
}

/** The length check the client runs before sending (user-flows §F3); the server answers 400. */
export function validateJobDescription(text: string): LengthCheck {
  const length = jobDescriptionLength(text);
  if (length < JOB_DESCRIPTION_MIN_CHARS) {
    return {
      ok: false,
      message: "That looks too short to be a job description (min 200 characters).",
    };
  }
  if (length > JOB_DESCRIPTION_MAX_CHARS) {
    return {
      ok: false,
      message: "Please trim it to 6,000 characters (requirements section is enough).",
    };
  }
  return { ok: true };
}
