import { describe, expect, it } from "vitest";
import type { AskStreamEvent } from "@/shared/contracts/ask";
import {
  BudgetExhaustedError,
  RateLimitedError,
  UpstreamError,
} from "@/shared/errors/domain-errors";
import { citationIndexOf } from "../domain/citation-mapper";
import { ASK_DIRECTLY_HINT, STANDARD_REFUSAL } from "../domain/refusal-policy";
import { AskQuestion } from "./ask-question";
import type {
  Clock,
  ConsumeResult,
  LlmChunk,
  LlmGateway,
  QuestionLog,
  QuestionLogEntry,
  RateLimiter,
} from "./ports";

const index = citationIndexOf([
  { title: "exp-ubix", sectionId: "exp-ubix", label: "§1.1 UBIX" },
  { title: "edu-utn", sectionId: "edu-utn", label: "§2.2 UTN" },
]);

class ScriptedGateway implements LlmGateway {
  calls = 0;
  constructor(private readonly script: (signal: AbortSignal) => AsyncIterable<LlmChunk>) {}
  streamAnswer(input: { signal: AbortSignal }) {
    this.calls += 1;
    return this.script(input.signal);
  }
}

function chunks(...items: LlmChunk[]) {
  return async function* () {
    for (const item of items) yield item;
  };
}

class FakeLimiter implements RateLimiter {
  calls = 0;
  constructor(private readonly result: ConsumeResult = { ok: true }) {}
  async consume() {
    this.calls += 1;
    return this.result;
  }
}

class MemoryLog implements QuestionLog {
  entries: QuestionLogEntry[] = [];
  async record(entry: QuestionLogEntry) {
    this.entries.push(entry);
  }
}

class StepClock implements Clock {
  private t = 1_000_000;
  now() {
    this.t += 250;
    return new Date(this.t);
  }
}

function setup(gateway: LlmGateway, limiter = new FakeLimiter()) {
  const log = new MemoryLog();
  const useCase = new AskQuestion({ gateway, limiter, log, clock: new StepClock(), index });
  return { useCase, log, limiter };
}

async function collect(
  useCase: AskQuestion,
  signal: AbortSignal = new AbortController().signal,
): Promise<AskStreamEvent[]> {
  const events: AskStreamEvent[] = [];
  for await (const event of useCase.execute(
    { question: "Has he led engineering teams?", history: [] },
    { ip: "203.0.113.7", signal },
  )) {
    events.push(event);
  }
  return events;
}

describe("AskQuestion", () => {
  it("streams text and a valid citation, then done", async () => {
    const gateway = new ScriptedGateway(
      chunks(
        { kind: "text", text: "Yes, he leads " },
        { kind: "text", text: "3 developers." },
        { kind: "citation", documentTitle: "exp-ubix" },
        { kind: "end" },
      ),
    );
    const { useCase, log } = setup(gateway);
    const events = await collect(useCase);

    expect(events.slice(0, 3)).toEqual([
      { type: "text", text: "Yes, he leads " },
      { type: "text", text: "3 developers." },
      { type: "citation", sectionId: "exp-ubix", label: "§1.1 UBIX" },
    ]);
    const done = events.at(-1);
    expect(done).toMatchObject({ type: "done", refused: false, citationsCount: 1 });
    expect(done?.type === "done" && done.latencyMs).toBeGreaterThan(0);
    expect(log.entries).toEqual([
      expect.objectContaining({
        question: "Has he led engineering teams?",
        refused: false,
        citationsCount: 1,
        answerChars: "Yes, he leads 3 developers.".length,
        completed: true,
      }),
    ]);
  });

  it("logs the model that answered: the last one the gateway reported", async () => {
    const gateway = new ScriptedGateway(
      chunks(
        { kind: "model", model: "claude-opus-5-5" },
        { kind: "text", text: "Partial " },
        { kind: "model", model: "claude-opus-4-8" },
        { kind: "text", text: "answer." },
        { kind: "end" },
      ),
    );
    const { useCase, log } = setup(gateway);
    const events = await collect(useCase);

    // The model is internal: it is never streamed to the visitor.
    expect(events.map((event) => event.type)).toEqual(["text", "text", "done"]);
    expect(log.entries).toEqual([
      expect.objectContaining({ model: "claude-opus-4-8", answerChars: 15, completed: true }),
    ]);
  });

  it("logs no model when the gateway reported none", async () => {
    const gateway = new ScriptedGateway(chunks({ kind: "text", text: "Answer." }, { kind: "end" }));
    const { useCase, log } = setup(gateway);
    await collect(useCase);
    expect(log.entries).toEqual([expect.objectContaining({ model: null })]);
  });

  it("drops citations to unknown sections and repeated citations", async () => {
    const gateway = new ScriptedGateway(
      chunks(
        { kind: "text", text: "Answer." },
        { kind: "citation", documentTitle: "exp-google" },
        { kind: "citation", documentTitle: null },
        { kind: "citation", documentTitle: "exp-ubix" },
        { kind: "citation", documentTitle: "exp-ubix" },
        { kind: "end" },
      ),
    );
    const events = await collect(setup(gateway).useCase);
    expect(events.filter((event) => event.type === "citation")).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ type: "done", citationsCount: 1 });
  });

  it("replaces a provider refusal with the standard refusal, without citations", async () => {
    const gateway = new ScriptedGateway(chunks({ kind: "refusal" }, { kind: "end" }));
    const { useCase, log } = setup(gateway);
    const events = await collect(useCase);
    expect(events).toEqual([
      { type: "text", text: STANDARD_REFUSAL },
      expect.objectContaining({ type: "done", refused: true, citationsCount: 0 }),
    ]);
    expect(log.entries[0]).toMatchObject({ refused: true, completed: true });
  });

  it("retracts partial text and citations when the provider refuses mid-answer", async () => {
    const gateway = new ScriptedGateway(
      chunks(
        { kind: "text", text: "Partial text that tripped the classifier" },
        { kind: "citation", documentTitle: "exp-ubix" },
        { kind: "refusal" },
        { kind: "end" },
      ),
    );
    const { useCase, log } = setup(gateway);
    const events = await collect(useCase);
    expect(events.slice(2)).toEqual([
      { type: "retract" },
      { type: "text", text: STANDARD_REFUSAL },
      expect.objectContaining({ type: "done", refused: true, citationsCount: 0 }),
    ]);
    expect(log.entries[0]).toMatchObject({
      refused: true,
      citationsCount: 0,
      answerChars: STANDARD_REFUSAL.length,
    });
  });

  it("marks an answer that opens with the standard refusal as refused (A-07 hint included)", async () => {
    const gateway = new ScriptedGateway(
      chunks({ kind: "text", text: `${STANDARD_REFUSAL} ${ASK_DIRECTLY_HINT}` }, { kind: "end" }),
    );
    const events = await collect(setup(gateway).useCase);
    expect(events.at(-1)).toMatchObject({ type: "done", refused: true });
  });

  it("stops before the LLM when the visitor is rate limited", async () => {
    const gateway = new ScriptedGateway(chunks({ kind: "end" }));
    const limiter = new FakeLimiter({ ok: false, error: new RateLimitedError(65) });
    const { useCase, log } = setup(gateway, limiter);
    const events = await collect(useCase);
    expect(events).toEqual([{ type: "error", code: "RATE_LIMITED", retryAfterSec: 65 }]);
    expect(gateway.calls).toBe(0);
    expect(log.entries).toEqual([]);
  });

  it("stops before the LLM when the daily budget is exhausted", async () => {
    const gateway = new ScriptedGateway(chunks({ kind: "end" }));
    const limiter = new FakeLimiter({ ok: false, error: new BudgetExhaustedError() });
    const events = await collect(setup(gateway, limiter).useCase);
    expect(events).toEqual([{ type: "error", code: "BUDGET_EXHAUSTED" }]);
    expect(gateway.calls).toBe(0);
  });

  it("turns a gateway failure into UPSTREAM_ERROR without done, logged as not completed", async () => {
    const gateway = new ScriptedGateway(async function* () {
      yield { kind: "text", text: "Partial" } satisfies LlmChunk;
      throw new UpstreamError("overloaded");
    });
    const { useCase, log } = setup(gateway);
    const events = await collect(useCase);
    expect(events).toEqual([
      { type: "text", text: "Partial" },
      { type: "error", code: "UPSTREAM_ERROR" },
    ]);
    expect(log.entries[0]).toMatchObject({ completed: false });
  });

  it("ends without done when the visitor aborts, logged as not completed", async () => {
    const controller = new AbortController();
    const gateway = new ScriptedGateway(async function* (signal) {
      yield { kind: "text", text: "Starting" } satisfies LlmChunk;
      controller.abort();
      if (signal.aborted) throw new DOMException("aborted", "AbortError");
      yield { kind: "end" } satisfies LlmChunk;
    });
    const { useCase, log } = setup(gateway);
    const events = await collect(useCase, controller.signal);
    expect(events).toEqual([{ type: "text", text: "Starting" }]);
    expect(log.entries[0]).toMatchObject({ completed: false });
  });

  it("still delivers the answer when the log fails", async () => {
    const gateway = new ScriptedGateway(chunks({ kind: "text", text: "Ok." }, { kind: "end" }));
    const log: QuestionLog = {
      record: async () => {
        throw new Error("db down");
      },
    };
    const useCase = new AskQuestion({
      gateway,
      limiter: new FakeLimiter(),
      log,
      clock: new StepClock(),
      index,
    });
    const events = await collect(useCase);
    expect(events.at(-1)).toMatchObject({ type: "done" });
  });
});
