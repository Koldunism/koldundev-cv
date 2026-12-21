import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { after } from "next/server";
import {
  type CitationDocument,
  toCitationDocuments,
} from "@/modules/profile/application/to-citation-documents";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { dailyCap } from "@/modules/rate-limit/domain/policy";
import { DrizzleRateLimiter } from "@/modules/rate-limit/infrastructure/drizzle-rate-limiter";
import { getDb } from "@/shared/db/client";
import { e2eModeEnabled } from "@/shared/testing/e2e-guard";
import { AskQuestion } from "../application/ask-question";
import { citationIndexOf } from "../domain/citation-mapper";
import { buildSystemPrompt } from "../domain/system-prompt";
import { AnthropicLlmGateway, ASK_MODEL } from "./anthropic-llm-gateway";
import { DrizzleQuestionLog } from "./drizzle-question-log";
import { ScriptedLlmGateway, ScriptedRateLimiter } from "./e2e-doubles";
import { NoopQuestionLog } from "./noop-question-log";

const MIN_SECRET_LENGTH = 32;

function rateLimitSecret(env: Record<string, string | undefined>): string {
  const secret = env.RATE_LIMIT_SECRET ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`RATE_LIMIT_SECRET must have at least ${MIN_SECRET_LENGTH} characters`);
  }
  return secret;
}

function firstExperienceTitle(documents: readonly CitationDocument[]): string {
  return documents.find((doc) => doc.sectionId.startsWith("exp-"))?.title ?? "";
}

let instance: AskQuestion | null = null;

/**
 * Composition root of Ask. Real adapters by default; in E2E mode (`E2E=1` set by the Playwright
 * runner, never honoured in Vercel production) the paid LLM and the database are replaced by
 * scripted doubles. Built on the first
 * request, so a missing secret fails that request instead of the build.
 */
export function getAskQuestion(env: Record<string, string | undefined> = process.env): AskQuestion {
  if (instance) return instance;

  const documents = toCitationDocuments(loadCv());
  const index = citationIndexOf(documents);
  const clock = { now: () => new Date() };

  if (e2eModeEnabled(env)) {
    instance = new AskQuestion({
      gateway: new ScriptedLlmGateway(firstExperienceTitle(documents)),
      limiter: new ScriptedRateLimiter(),
      log: new NoopQuestionLog(),
      clock,
      index,
    });
    return instance;
  }

  const client = new Anthropic();
  instance = new AskQuestion({
    gateway: new AnthropicLlmGateway({
      client: { create: (params, options) => client.beta.messages.create(params, options) },
      documents,
      system: buildSystemPrompt(),
    }),
    limiter: new DrizzleRateLimiter({
      db: getDb(),
      secret: rateLimitSecret(env),
      dailyCap: dailyCap(env),
      defer: (task) => after(task),
    }),
    log: new DrizzleQuestionLog({ db: getDb(), requestedModel: ASK_MODEL }),
    clock,
    index,
  });
  return instance;
}
