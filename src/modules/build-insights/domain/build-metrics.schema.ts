import { z } from "zod";

const Percent = z.number().int().min(0).max(100);

/** Real figures of one CI run, written to `build-metrics.json` and read by "How this was built". */
export const BuildMetricsSchema = z.strictObject({
  generatedAt: z.iso.datetime(),
  commitSha: z.string().regex(/^[0-9a-f]{40}$/),
  commitCount: z.number().int().positive(),
  tests: z
    .strictObject({ passed: z.number().int().min(0), total: z.number().int().min(0) })
    .refine((tests) => tests.passed <= tests.total, "passed cannot exceed total"),
  coveragePct: z.number().min(0).max(100),
  lighthouse: z.strictObject({
    performance: Percent,
    accessibility: Percent,
    bestPractices: Percent,
    seo: Percent,
  }),
  secretsScan: z.strictObject({
    status: z.enum(["pass", "fail"]),
    findings: z.number().int().min(0),
  }),
});

export type BuildMetrics = z.infer<typeof BuildMetricsSchema>;
