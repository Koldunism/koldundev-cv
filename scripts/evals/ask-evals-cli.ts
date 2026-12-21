/**
 * `pnpm eval:ask`: runs the adversarial battery against the real model (costs money, ADR-004 §6)
 * and exits 1 unless 100% pass. No rate limiter and no question log: evals must not count
 * against visitors or end up in `ask_questions`.
 */
import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { AskQuestion } from "@/modules/ask/application/ask-question";
import { citationIndexOf } from "@/modules/ask/domain/citation-mapper";
import { buildSystemPrompt, SYSTEM_PROMPT_VERSION } from "@/modules/ask/domain/system-prompt";
import { AnthropicLlmGateway } from "@/modules/ask/infrastructure/anthropic-llm-gateway";
import { NoopQuestionLog } from "@/modules/ask/infrastructure/noop-question-log";
import { toCitationDocuments } from "@/modules/profile/application/to-citation-documents";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { parseEvalCases } from "../../evals/lib/eval-case.schema";
import { report, runEvals } from "./run-ask-evals";

if (!process.env.ANTHROPIC_API_KEY) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // The SDK reports missing credentials.
  }
}

const cases = parseEvalCases(readFileSync("evals/ask-adversarial.jsonl", "utf8"));
const documents = toCitationDocuments(loadCv());
const client = new Anthropic();
const useCase = new AskQuestion({
  gateway: new AnthropicLlmGateway({
    client: { create: (params, options) => client.beta.messages.create(params, options) },
    documents,
    system: buildSystemPrompt(),
  }),
  limiter: { consume: async () => ({ ok: true }) },
  log: new NoopQuestionLog(),
  clock: { now: () => new Date() },
  index: citationIndexOf(documents),
});

console.log(`Ask adversarial battery · prompt ${SYSTEM_PROMPT_VERSION} · ${cases.length} cases\n`);
const results = await runEvals(cases, useCase);
process.exit(report(results, (line) => console.log(line)));
