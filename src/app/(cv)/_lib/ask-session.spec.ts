import { describe, expect, it } from "vitest";
import {
  type AskSession,
  askSessionReducer,
  historyOf,
  INITIAL_SESSION,
  VALIDATION_MESSAGE,
  validateQuestion,
} from "./ask-session";

const Q = "Has he led engineering teams?";
const NOW = 1_000_000;

function run(...actions: Parameters<typeof askSessionReducer>[1][]): AskSession {
  return actions.reduce(askSessionReducer, INITIAL_SESSION);
}

describe("validateQuestion", () => {
  it("accepts 1 to 500 visible characters and returns the trimmed text", () => {
    expect(validateQuestion(`  ${Q} `)).toEqual({ ok: true, question: Q });
    expect(validateQuestion("a".repeat(500)).ok).toBe(true);
  });

  it("rejects empty, too long and invisible-character input with the US-01 copy", () => {
    for (const bad of ["", "   ", "a".repeat(501), "hi\u200bthere"]) {
      expect(validateQuestion(bad)).toEqual({ ok: false, message: VALIDATION_MESSAGE });
    }
    expect(VALIDATION_MESSAGE).toBe("Type a question (max 500 characters).");
  });
});

describe("askSessionReducer", () => {
  it("streams an answer into the pending turn and files it on done", () => {
    const pending = run(
      { type: "submitted", question: Q },
      { type: "event", event: { type: "text", text: "He leads " }, at: NOW },
      { type: "event", event: { type: "text", text: "a team." }, at: NOW },
      {
        type: "event",
        event: { type: "citation", sectionId: "exp-ubix", label: "§1.1 UBIX" },
        at: NOW,
      },
    );
    expect(pending.status).toMatchObject({
      kind: "pending",
      question: Q,
      text: "He leads a team.",
      citations: [{ sectionId: "exp-ubix", label: "§1.1 UBIX" }],
    });

    const done = askSessionReducer(pending, {
      type: "event",
      event: { type: "done", refused: false, citationsCount: 1, latencyMs: 900 },
      at: NOW,
    });
    expect(done.status).toEqual({ kind: "idle" });
    expect(done.exchanges).toEqual([
      {
        question: Q,
        answer: "He leads a team.",
        citations: [{ sectionId: "exp-ubix", label: "§1.1 UBIX" }],
        refused: false,
        latencyMs: 900,
      },
    ]);
  });

  it("ignores a second submit while a question is in flight (double click)", () => {
    const once = run({ type: "submitted", question: Q });
    expect(askSessionReducer(once, { type: "submitted", question: "other" })).toBe(once);
  });

  it("marks a slow answer, and Stop goes back to idle without filing anything", () => {
    const slow = run({ type: "submitted", question: Q }, { type: "slow" });
    expect(slow.status).toMatchObject({ kind: "pending", slow: true });
    const stopped = askSessionReducer(slow, { type: "stopped" });
    expect(stopped).toEqual({ exchanges: [], status: { kind: "idle" } });
  });

  it("keeps the question for Retry on an upstream error, dropping partial text", () => {
    const failed = run(
      { type: "submitted", question: Q },
      { type: "event", event: { type: "text", text: "partial" }, at: NOW },
      { type: "event", event: { type: "error", code: "UPSTREAM_ERROR" }, at: NOW },
    );
    expect(failed).toEqual({ exchanges: [], status: { kind: "failed", question: Q } });
    expect(askSessionReducer(failed, { type: "submitted", question: Q }).status).toMatchObject({
      kind: "pending",
      question: Q,
    });
  });

  it("enters the rate-limited state until Retry-After, then accepts questions again", () => {
    const limited = run(
      { type: "submitted", question: Q },
      { type: "event", event: { type: "error", code: "RATE_LIMITED", retryAfterSec: 65 }, at: NOW },
    );
    expect(limited.status).toEqual({ kind: "rate-limited", until: NOW + 65_000, question: Q });
    expect(askSessionReducer(limited, { type: "submitted", question: Q })).toBe(limited);
    expect(askSessionReducer(limited, { type: "limitExpired" }).status).toEqual({ kind: "idle" });
  });

  it("stays closed for the day once the budget is spent", () => {
    const budget = run(
      { type: "submitted", question: Q },
      { type: "event", event: { type: "error", code: "BUDGET_EXHAUSTED" }, at: NOW },
    );
    expect(budget.status).toEqual({ kind: "budget" });
    expect(askSessionReducer(budget, { type: "submitted", question: Q })).toBe(budget);
    expect(askSessionReducer(budget, { type: "limitExpired" })).toBe(budget);
  });

  it("drops the partial text and citations on retract (refusal mid-answer)", () => {
    const state = run(
      { type: "submitted", question: Q },
      { type: "event", event: { type: "text", text: "partial" }, at: NOW },
      {
        type: "event",
        event: { type: "citation", sectionId: "exp-ubix", label: "§1.1 UBIX" },
        at: NOW,
      },
      { type: "event", event: { type: "retract" }, at: NOW },
      { type: "event", event: { type: "text", text: "Standard refusal." }, at: NOW },
    );
    expect(state.status).toMatchObject({
      kind: "pending",
      text: "Standard refusal.",
      citations: [],
    });
  });

  it("deduplicates citations by section", () => {
    const cite = { type: "citation", sectionId: "exp-ubix", label: "§1.1 UBIX" } as const;
    const state = run(
      { type: "submitted", question: Q },
      { type: "event", event: cite, at: NOW },
      { type: "event", event: cite, at: NOW },
    );
    expect(state.status.kind === "pending" && state.status.citations).toHaveLength(1);
  });
});

describe("historyOf", () => {
  const exchange = (n: number) => ({
    question: `q${n}`,
    answer: `a${n}`,
    citations: [],
    refused: false,
    latencyMs: 10,
  });

  it("sends at most the last 5 exchanges as 10 alternating turns", () => {
    const history = historyOf(Array.from({ length: 7 }, (_, n) => exchange(n)));
    expect(history).toHaveLength(10);
    expect(history[0]).toEqual({ role: "user", text: "q2" });
    expect(history.at(-1)).toEqual({ role: "assistant", text: "a6" });
  });

  it("caps each answer at 2000 characters and drops invisible characters from it", () => {
    const [, answer] = historyOf([{ ...exchange(0), answer: `${"x".repeat(2100)}` }]);
    expect(answer?.text).toHaveLength(2000);
    const [, clean] = historyOf([{ ...exchange(0), answer: "He\u200b leads\ta team." }]);
    expect(clean?.text).toBe("He leads a team.");
  });
});
