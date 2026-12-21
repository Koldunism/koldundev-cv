import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import type { CitationDocument } from "@/modules/profile/application/to-citation-documents";
import type { Turn } from "@/shared/contracts/ask";
import { UpstreamError } from "@/shared/errors/domain-errors";
import type { LlmChunk, LlmGateway } from "../application/ports";

export const ASK_MODEL = "claude-opus-5-5";
const MAX_TOKENS = 1024;
/** Under the route's `maxDuration` (30 s), retries included. */
const DEADLINE_MS = 25_000;
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

type StreamParams = Anthropic.Beta.Messages.MessageCreateParamsStreaming;
type StreamEvent = Anthropic.Beta.Messages.BetaRawMessageStreamEvent;

/** The slice of the SDK this adapter uses (`client.beta.messages.create`), so tests can fake it. */
export type MessagesStreamer = {
  create(
    params: StreamParams,
    options: { signal: AbortSignal; maxRetries: number },
  ): PromiseLike<AsyncIterable<StreamEvent>>;
};

type Deps = { client: MessagesStreamer; documents: readonly CitationDocument[]; system: string };

/**
 * Claude adapter for Ask (ADR-004): Opus 5.5 at low effort, the CV as custom-content documents
 * with Citations, the documents cached as a stable prefix, and server-side fallbacks for
 * refusals. The visitor's text only ever goes in `user` turns.
 */
export class AnthropicLlmGateway implements LlmGateway {
  constructor(private readonly deps: Deps) {}

  buildRequest(question: string, history: readonly Turn[]): StreamParams {
    const documents = this.deps.documents.map(
      (doc, index, all): Anthropic.Beta.Messages.BetaRequestDocumentBlock => ({
        type: "document",
        source: {
          type: "content",
          content: doc.chunks.map((text) => ({ type: "text" as const, text })),
        },
        title: doc.title,
        citations: { enabled: true },
        // The last document closes the cached prefix (system prompt + every document).
        ...(index === all.length - 1 ? { cache_control: { type: "ephemeral" as const } } : {}),
      }),
    );

    const turns = [...history, { role: "user" as const, text: question }];
    const [first, ...rest] = turns;
    const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [
      { role: "user", content: [...documents, { type: "text", text: first?.text ?? question }] },
      ...rest.map((turn) => ({ role: turn.role, content: turn.text })),
    ];

    return {
      model: ASK_MODEL,
      max_tokens: MAX_TOKENS,
      stream: true,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: this.deps.system,
      messages,
    };
  }

  async *streamAnswer(input: {
    question: string;
    history: readonly Turn[];
    signal: AbortSignal;
  }): AsyncGenerator<LlmChunk> {
    const signal = AbortSignal.any([input.signal, AbortSignal.timeout(DEADLINE_MS)]);
    try {
      const stream = await this.deps.client.create(
        this.buildRequest(input.question, input.history),
        { signal, maxRetries: 1 },
      );
      for await (const event of stream) {
        if (event.type === "message_start") {
          // A fallback before any output already names the fallback model here.
          yield { kind: "model", model: event.message.model };
        } else if (
          event.type === "content_block_start" &&
          event.content_block.type === "fallback"
        ) {
          // A fallback partway through: the next model continues on the same stream.
          yield { kind: "model", model: event.content_block.to.model };
        } else if (event.type === "content_block_delta") {
          if (event.delta.type === "text_delta") {
            yield { kind: "text", text: event.delta.text };
          } else if (event.delta.type === "citations_delta") {
            const { citation } = event.delta;
            yield {
              kind: "citation",
              documentTitle: "document_title" in citation ? citation.document_title : null,
            };
          }
        } else if (event.type === "message_delta" && event.delta.stop_reason === "refusal") {
          yield { kind: "refusal" };
        }
      }
      yield { kind: "end" };
    } catch (error) {
      // The visitor left: let the abort propagate as is. Anything else (API errors, the deadline)
      // is the provider failing.
      if (input.signal.aborted) throw error;
      throw new UpstreamError(error instanceof Error ? error.name : "Upstream failure");
    }
  }
}
