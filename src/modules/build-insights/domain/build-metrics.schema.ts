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
  /** The run that produced the file; only runs of this repository are accepted. */
  ciRunUrl: z
    .string()
    .regex(/^https:\/\/github\.com\/Koldunism\/koldundev-cv\/actions\/runs\/\d+$/)
    .optional(),
});

export type BuildMetrics = z.infer<typeof BuildMetricsSchema>;

/** What the build knows about the last CI run: fresh, older than 30 days, or nothing usable. */
export type BuildMetricsState =
  { status: "ok" | "stale"; metrics: BuildMetrics } | { status: "absent" };
