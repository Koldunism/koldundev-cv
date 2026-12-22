/**
 * `pnpm eval:job-fit`: runs the Job Fit set against the real model (costs money, ADR-004 §6) and
 * exits 1 unless 100% pass (US-02 #4). Calls the gateway directly: no rate limiter, nothing stored.
 */
import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { citableSectionsOf } from "@/modules/job-fit/application/citable-sections";
import { sectionIndexOf } from "@/modules/job-fit/domain/fit-assessment";
import {
  buildJobFitSystemPrompt,
  JOB_FIT_PROMPT_VERSION,
} from "@/modules/job-fit/domain/system-prompt";
import { AnthropicJobFitGateway } from "@/modules/job-fit/infrastructure/anthropic-job-fit-gateway";
import { toCitationDocuments } from "@/modules/profile/application/to-citation-documents";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { parseJobFitEvalCases } from "../../evals/lib/job-fit-case.schema";
import { reportJobFit, runJobFitEvals } from "./run-job-fit-evals";

if (!process.env.ANTHROPIC_API_KEY) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // The SDK reports missing credentials.
  }
}

const cases = parseJobFitEvalCases(readFileSync("evals/job-fit-set.jsonl", "utf8"));
const sections = citableSectionsOf(toCitationDocuments(loadCv()));
const client = new Anthropic();
const gateway = new AnthropicJobFitGateway({
  client: { create: (params, options) => client.beta.messages.create(params, options) },
  sections,
  system: buildJobFitSystemPrompt(),
});

console.log(`Job Fit set · prompt ${JOB_FIT_PROMPT_VERSION} · ${cases.length} cases\n`);
const results = await runJobFitEvals(cases, gateway, sectionIndexOf(sections));
process.exit(reportJobFit(results, (line) => console.log(line)));
