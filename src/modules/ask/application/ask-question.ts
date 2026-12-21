import type { AskRequest, AskStreamEvent } from "@/shared/contracts/ask";
import { type CitationIndex, mapCitation } from "../domain/citation-mapper";
import { isRefusal, STANDARD_REFUSAL } from "../domain/refusal-policy";
import type { Clock, LlmGateway, QuestionLog, QuestionLogEntry, RateLimiter } from "./ports";

export type AskQuestionDeps = {
  gateway: LlmGateway;
  limiter: RateLimiter;
  log: QuestionLog;
  clock: Clock;
  index: CitationIndex;
};

export type AskContext = { ip: string | null; signal: AbortSignal };

/**
 * Answers one question as a stream of `AskStreamEvent`, in this order: rate limit and budget
 * (before any LLM call), the LLM stream with citations mapped to page sections, then `done`.
 * The question is logged only after the stream has closed, so a failing log never delays or
 * breaks the answer.
 */
export class AskQuestion {
  constructor(private readonly deps: AskQuestionDeps) {}

  async *execute(request: AskRequest, context: AskContext): AsyncGenerator<AskStreamEvent> {
    const { gateway, limiter, clock, index } = this.deps;
    const started = clock.now();

    const allowed = await limiter.consume({ feature: "ask", ip: context.ip, now: started });
    if (!allowed.ok) {
      const { error } = allowed;
      yield error.code === "RATE_LIMITED"
        ? { type: "error", code: error.code, retryAfterSec: error.retryAfterSec }
        : { type: "error", code: error.code };
      return;
    }

    let answer = "";
    let providerRefused = false;
    let completed = false;
    let model: string | null = null;
    const cited = new Set<string>();

    try {
      for await (const chunk of gateway.streamAnswer({
        question: request.question,
        history: request.history,
        signal: context.signal,
      })) {
        if (chunk.kind === "text") {
          answer += chunk.text;
          yield { type: "text", text: chunk.text };
        } else if (chunk.kind === "citation") {
          const target = mapCitation(chunk.documentTitle, index, cited);
          if (target) {
            cited.add(target.sectionId);
            yield { type: "citation", sectionId: target.sectionId, label: target.label };
          }
        } else if (chunk.kind === "refusal") {
          // No model answered: whatever was streamed is withdrawn, citations included
          // (server-side fallback docs: "discard the text").
          providerRefused = true;
          if (answer !== "" || cited.size > 0) yield { type: "retract" };
          answer = STANDARD_REFUSAL;
          cited.clear();
          yield { type: "text", text: STANDARD_REFUSAL };
        } else if (chunk.kind === "model") {
          model = chunk.model;
        } else {
          break;
        }
      }

      if (context.signal.aborted) return;
      completed = true;
      const refused = providerRefused || isRefusal(answer);
      yield {
        type: "done",
        refused,
        citationsCount: cited.size,
        latencyMs: clock.now().getTime() - started.getTime(),
      };
    } catch {
      // An abort is not an error: the visitor is gone and nobody reads the stream.
      if (!context.signal.aborted) yield { type: "error", code: "UPSTREAM_ERROR" };
    } finally {
      await this.record({
        question: request.question,
        answerChars: answer.length,
        citationsCount: cited.size,
        refused: providerRefused || isRefusal(answer),
        latencyMs: clock.now().getTime() - started.getTime(),
        completed,
        model,
      });
    }
  }

  private async record(entry: QuestionLogEntry): Promise<void> {
    try {
      await this.deps.log.record(entry);
    } catch (error) {
      // Never the question text (privacy, US-04): only what failed.
      console.error("ask: question log failed", error instanceof Error ? error.name : "unknown");
    }
  }
}
