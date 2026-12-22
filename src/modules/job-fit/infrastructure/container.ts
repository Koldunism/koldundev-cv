import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { after } from "next/server";
import { toCitationDocuments } from "@/modules/profile/application/to-citation-documents";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { dailyCap } from "@/modules/rate-limit/domain/policy";
import { DrizzleRateLimiter } from "@/modules/rate-limit/infrastructure/drizzle-rate-limiter";
import { rateLimitSecret } from "@/modules/rate-limit/infrastructure/rate-limit-secret";
import { ScriptedRateLimiter } from "@/modules/rate-limit/infrastructure/scripted-rate-limiter";
import { getDb } from "@/shared/db/client";
import { e2eModeEnabled } from "@/shared/testing/e2e-guard";
import { AnalyzeJobFit } from "../application/analyze-job-fit";
import { citableSectionsOf } from "../application/citable-sections";
import type { JobFitLogEntry } from "../application/ports";
import { sectionIndexOf } from "../domain/fit-assessment";
import { buildJobFitSystemPrompt } from "../domain/system-prompt";
import { AnthropicJobFitGateway } from "./anthropic-job-fit-gateway";
import { ScriptedJobFitGateway } from "./e2e-doubles";

/** Counts only: the job description never reaches the logs (US-01 §5). */
function logToConsole(entry: JobFitLogEntry): void {
  console.info("job-fit", JSON.stringify(entry));
}

let instance: AnalyzeJobFit | null = null;

/**
 * Composition root of Job Fit. Real adapters by default; in E2E mode (`E2E=1`, never honoured in
 * Vercel production) the paid LLM and the database are replaced by scripted doubles. Built on the
 * first request, so a missing secret fails that request instead of the build.
 */
export function getAnalyzeJobFit(
  env: Record<string, string | undefined> = process.env,
): AnalyzeJobFit {
  if (instance) return instance;

  const sections = citableSectionsOf(toCitationDocuments(loadCv()));
  const clock = { now: () => new Date() };

  if (e2eModeEnabled(env)) {
    instance = new AnalyzeJobFit({
      gateway: new ScriptedJobFitGateway(),
      limiter: new ScriptedRateLimiter(),
      clock,
      sections: sectionIndexOf(sections),
      log: logToConsole,
    });
    return instance;
  }

  const client = new Anthropic();
  instance = new AnalyzeJobFit({
    gateway: new AnthropicJobFitGateway({
      client: { create: (params, options) => client.beta.messages.create(params, options) },
      sections,
      system: buildJobFitSystemPrompt(),
    }),
    limiter: new DrizzleRateLimiter({
      db: getDb(),
      secret: rateLimitSecret(env),
      dailyCap: dailyCap(env),
      defer: (task) => after(task),
    }),
    clock,
    sections: sectionIndexOf(sections),
    log: logToConsole,
  });
  return instance;
}
