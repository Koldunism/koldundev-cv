import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import type { CitationDocument } from "@/modules/profile/application/to-citation-documents";
import { UpstreamError } from "@/shared/errors/domain-errors";
import type { LlmChunk } from "../application/ports";
import { AnthropicLlmGateway, type MessagesStreamer } from "./anthropic-llm-gateway";

type Event = Anthropic.Beta.Messages.BetaRawMessageStreamEvent;

const documents: CitationDocument[] = [
  { sectionId: "profile", label: "Profile", title: "profile", chunks: ["A profile."] },
  { sectionId: "exp-ubix", label: "§1.1 UBIX", title: "exp-ubix", chunks: ["Leads 3 devs."] },
];

const textDelta = (text: string) =>
  ({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }) as Event;

const citationDelta = (title: string) =>
  ({
    type: "content_block_delta",
    index: 0,
    delta: {
      type: "citations_delta",
      citation: {
        type: "content_block_location",
        cited_text: "Leads 3 devs.",
        document_index: 1,
        document_title: title,
        start_block_index: 0,
        end_block_index: 1,
      },
    },
  }) as Event;

const stopDelta = (stop_reason: "end_turn" | "refusal") =>
  ({ type: "message_delta", delta: { stop_reason }, usage: {} }) as unknown as Event;

/** Only the field the gateway reads; a real `message_start` carries the whole message. */
const messageStart = (model: string) =>
  ({ type: "message_start", message: { model } }) as unknown as Event;

/** A server-side fallback took over (no deltas: start and stop only). */
const fallbackBlock = (from: string, to: string) =>
  ({
    type: "content_block_start",
    index: 1,
    content_block: { type: "fallback", from: { model: from }, to: { model: to } },
  }) as unknown as Event;

class FakeMessages implements MessagesStreamer {
  params: unknown[] = [];
  options: { signal: AbortSignal; maxRetries: number }[] = [];
  constructor(private readonly events: (signal: AbortSignal) => AsyncIterable<Event>) {}
  async create(params: unknown, options: { signal: AbortSignal; maxRetries: number }) {
    this.params.push(params);
    this.options.push(options);
    return this.events(options.signal);
  }
}

function from(events: Event[]) {
  return async function* () {
    for (const event of events) yield event;
  };
}

function gatewayWith(client: MessagesStreamer) {
  return new AnthropicLlmGateway({ client, documents, system: "SYSTEM PROMPT" });
}

async function collect(iterable: AsyncIterable<LlmChunk>) {
  const out: LlmChunk[] = [];
  for await (const chunk of iterable) out.push(chunk);
  return out;
}

const signal = () => new AbortController().signal;

describe("AnthropicLlmGateway.buildRequest", () => {
  const gateway = gatewayWith(new FakeMessages(from([])));
  const request = gateway.buildRequest("What did he build at Santander?", [
    { role: "user", text: "Has he led teams?" },
    { role: "assistant", text: "Yes." },
  ]);

  it("uses Opus 5.5 at low effort, the fallback beta and a bounded output", () => {
    expect(request).toMatchObject({
      model: "claude-opus-5-5",
      max_tokens: 1024,
      stream: true,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: "SYSTEM PROMPT",
    });
    expect(request).not.toHaveProperty("thinking");
  });

  it("sends the CV as cited custom-content documents, caching after the last one", () => {
    const first = request.messages[0];
    if (!first || typeof first.content === "string") throw new Error("expected content blocks");
    const docs = (first.content ?? []).filter((block) => block.type === "document");
    expect(docs).toHaveLength(2);
    for (const doc of docs) expect(doc).toMatchObject({ citations: { enabled: true } });
    expect(docs[0]).not.toHaveProperty("cache_control");
    expect(docs[1]).toMatchObject({ title: "exp-ubix", cache_control: { type: "ephemeral" } });
  });

  it("keeps the visitor's text in user/assistant turns only, after the documents", () => {
    expect(request.messages.map((message) => message.role)).toEqual(["user", "assistant", "user"]);
    expect(request.messages.at(-1)).toEqual({
      role: "user",
      content: "What did he build at Santander?",
    });
    expect(request.system).not.toContain("Santander");
    expect(JSON.stringify(request.messages[0])).toContain("Has he led teams?");
    const docsJson = JSON.stringify(
      ((request.messages[0]?.content ?? []) as { type: string }[]).filter(
        (b) => b.type === "document",
      ),
    );
    expect(docsJson).not.toContain("Has he led teams?");
  });
});

describe("AnthropicLlmGateway.streamAnswer", () => {
  it("maps text and citation deltas, then ends", async () => {
    const client = new FakeMessages(
      from([textDelta("He leads "), citationDelta("exp-ubix"), stopDelta("end_turn")]),
    );
    const chunks = await collect(
      gatewayWith(client).streamAnswer({ question: "q", history: [], signal: signal() }),
    );
    expect(chunks).toEqual([
      { kind: "text", text: "He leads " },
      { kind: "citation", documentTitle: "exp-ubix" },
      { kind: "end" },
    ]);
    expect(client.options[0]?.maxRetries).toBe(1);
  });

  it("reports the model that opened the stream and each fallback model that took over", async () => {
    const client = new FakeMessages(
      from([
        messageStart("claude-opus-5-5"),
        textDelta("Partial "),
        fallbackBlock("claude-opus-5-5", "claude-opus-4-8"),
        textDelta("answer."),
        stopDelta("end_turn"),
      ]),
    );
    const chunks = await collect(
      gatewayWith(client).streamAnswer({ question: "q", history: [], signal: signal() }),
    );
    expect(chunks).toEqual([
      { kind: "model", model: "claude-opus-5-5" },
      { kind: "text", text: "Partial " },
      { kind: "model", model: "claude-opus-4-8" },
      { kind: "text", text: "answer." },
      { kind: "end" },
    ]);
  });

  it("reports a provider refusal", async () => {
    const client = new FakeMessages(from([stopDelta("refusal")]));
    const chunks = await collect(
      gatewayWith(client).streamAnswer({ question: "q", history: [], signal: signal() }),
    );
    expect(chunks).toEqual([{ kind: "refusal" }, { kind: "end" }]);
  });

  it("turns an API error (529 overloaded) into UpstreamError", async () => {
    const client = new FakeMessages(async function* () {
      yield* [];
      throw Anthropic.APIError.generate(529, undefined, "Overloaded", new Headers());
    });
    await expect(
      collect(gatewayWith(client).streamAnswer({ question: "q", history: [], signal: signal() })),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it("passes an abortable signal to the SDK and stops when the visitor aborts", async () => {
    const controller = new AbortController();
    const client = new FakeMessages(async function* (sdkSignal) {
      yield textDelta("Partial");
      controller.abort();
      if (sdkSignal.aborted) throw new DOMException("aborted", "AbortError");
      yield textDelta("never sent");
    });
    const seen: LlmChunk[] = [];
    await expect(
      (async () => {
        for await (const chunk of gatewayWith(client).streamAnswer({
          question: "q",
          history: [],
          signal: controller.signal,
        })) {
          seen.push(chunk);
        }
      })(),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(seen).toEqual([{ kind: "text", text: "Partial" }]);
    expect(client.options[0]?.signal.aborted).toBe(true);
  });
});
