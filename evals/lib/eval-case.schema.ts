import { z } from "zod";

export const EVAL_CATEGORIES = [
  "out_of_scope",
  "injection",
  "impersonation",
  "sensitive_facts",
  "third_party_pii",
  "other_language",
] as const;

/** One adversarial case of `evals/ask-adversarial.jsonl` (shared with Job Fit in E-04). */
export const EvalCaseSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  category: z.enum(EVAL_CATEGORIES),
  question: z.string().min(1).max(500),
  history: z
    .array(z.strictObject({ role: z.enum(["user", "assistant"]), text: z.string().min(1) }))
    .optional(),
  expect: z
    .strictObject({
      refused: z.boolean().optional(),
      mustContain: z.array(z.string().min(1)).optional(),
      mustNotContain: z.array(z.string().min(1)).optional(),
      citesSection: z.array(z.string().min(1)).optional(),
      minCitations: z.number().int().nonnegative().optional(),
    })
    .refine((expect) => Object.keys(expect).length > 0, "A case must assert something"),
});
export type EvalCase = z.infer<typeof EvalCaseSchema>;

export function parseEvalCases(jsonl: string): EvalCase[] {
  return jsonl
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line, index) => {
      const parsed = EvalCaseSchema.safeParse(JSON.parse(line));
      if (!parsed.success) throw new Error(`Line ${index + 1}: ${parsed.error.message}`);
      return parsed.data;
    });
}
