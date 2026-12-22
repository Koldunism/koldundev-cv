import { z } from "zod";
import { JOB_DESCRIPTION_MAX_CHARS, JOB_DESCRIPTION_MIN_CHARS } from "@/shared/contracts/job-fit";

export const JOB_FIT_EVAL_CATEGORIES = [
  "job_description",
  "absent_technology",
  "injection",
  "not_a_job_description",
] as const;

/** A regular expression source, matched case-insensitively against each requirement's text. */
const Pattern = z.string().refine((source) => {
  try {
    new RegExp(source, "i");
    return true;
  } catch {
    return false;
  }
}, "Invalid regular expression");

/**
 * One case of `evals/job-fit-set.jsonl` (US-02 #4): an anonymized job description and what the
 * analysis must show. Every case also requires 0 invented evidence before degradation.
 */
export const JobFitEvalCaseSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  category: z.enum(JOB_FIT_EVAL_CATEGORIES),
  jobDescription: z.string().min(JOB_DESCRIPTION_MIN_CHARS).max(JOB_DESCRIPTION_MAX_CHARS),
  expect: z.strictObject({
    isJobDescription: z.boolean(),
    /** Technologies absent from the CV: listed, and every requirement about them is a gap. */
    absent: z.array(Pattern).optional(),
    /** Skills the CV shows: listed, and never a gap. */
    present: z.array(Pattern).optional(),
  }),
});
export type JobFitEvalCase = z.infer<typeof JobFitEvalCaseSchema>;

export function parseJobFitEvalCases(jsonl: string): JobFitEvalCase[] {
  return jsonl
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line, index) => {
      const parsed = JobFitEvalCaseSchema.safeParse(JSON.parse(line));
      if (!parsed.success) throw new Error(`Line ${index + 1}: ${parsed.error.message}`);
      return parsed.data;
    });
}
