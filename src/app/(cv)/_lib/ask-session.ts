import {
  AskRequestSchema,
  type AskStreamEvent,
  FORBIDDEN_CHARS,
  HISTORY_MAX_TURNS,
  TURN_MAX_CHARS,
  type Turn,
} from "@/shared/contracts/ask";

export const VALIDATION_MESSAGE = "Type a question (max 500 characters).";

export type Citation = { sectionId: string; label: string };

export type Exchange = {
  question: string;
  answer: string;
  citations: Citation[];
  refused: boolean;
  latencyMs: number;
};

export type SessionStatus =
  | { kind: "idle" }
  | { kind: "pending"; question: string; text: string; citations: Citation[]; slow: boolean }
  | { kind: "failed"; question: string }
  | { kind: "rate-limited"; until: number; question: string }
  | { kind: "budget" };

/** One visitor's conversation, in memory only: nothing is stored in the browser. */
export type AskSession = { exchanges: Exchange[]; status: SessionStatus };

export type AskSessionAction =
  | { type: "submitted"; question: string }
  | { type: "event"; event: AskStreamEvent; at: number }
  | { type: "slow" }
  | { type: "stopped" }
  | { type: "limitExpired" };

export const INITIAL_SESSION: AskSession = { exchanges: [], status: { kind: "idle" } };

/** Same rule as the server (AskRequestSchema), so the visitor learns before a request is sent. */
export function validateQuestion(
  input: string,
): { ok: true; question: string } | { ok: false; message: string } {
  const parsed = AskRequestSchema.shape.question.safeParse(input);
  return parsed.success
    ? { ok: true, question: parsed.data }
    : { ok: false, message: VALIDATION_MESSAGE };
}

function onEvent(session: AskSession, event: AskStreamEvent, at: number): AskSession {
  const { status } = session;
  if (status.kind !== "pending") return session;
  switch (event.type) {
    case "text":
      return { ...session, status: { ...status, text: status.text + event.text } };
    case "retract":
      return { ...session, status: { ...status, text: "", citations: [] } };
    case "citation":
      if (status.citations.some((citation) => citation.sectionId === event.sectionId)) {
        return session;
      }
      return {
        ...session,
        status: {
          ...status,
          citations: [...status.citations, { sectionId: event.sectionId, label: event.label }],
        },
      };
    case "done":
      return {
        exchanges: [
          ...session.exchanges,
          {
            question: status.question,
            answer: status.text,
            citations: status.citations,
            refused: event.refused,
            latencyMs: event.latencyMs,
          },
        ],
        status: { kind: "idle" },
      };
    case "error":
      if (event.code === "RATE_LIMITED") {
        const seconds = event.retryAfterSec ?? 60;
        return {
          ...session,
          status: { kind: "rate-limited", until: at + seconds * 1000, question: status.question },
        };
      }
      if (event.code === "BUDGET_EXHAUSTED") return { ...session, status: { kind: "budget" } };
      return { ...session, status: { kind: "failed", question: status.question } };
  }
}

export function askSessionReducer(session: AskSession, action: AskSessionAction): AskSession {
  const { status } = session;
  switch (action.type) {
    case "submitted":
      // One question at a time; while limited or out of budget nothing is sent.
      if (status.kind !== "idle" && status.kind !== "failed") return session;
      return {
        ...session,
        status: {
          kind: "pending",
          question: action.question,
          text: "",
          citations: [],
          slow: false,
        },
      };
    case "event":
      return onEvent(session, action.event, action.at);
    case "slow":
      return status.kind === "pending"
        ? { ...session, status: { ...status, slow: true } }
        : session;
    case "stopped":
      return status.kind === "pending" ? { ...session, status: { kind: "idle" } } : session;
    case "limitExpired":
      return status.kind === "rate-limited" ? { ...session, status: { kind: "idle" } } : session;
  }
}

const INVISIBLE = new RegExp(FORBIDDEN_CHARS.source, "g");

/** An answer as a history turn: within the contract's limits, never failing its validation. */
function assistantTurn(answer: string): string {
  return answer.replace(INVISIBLE, " ").replace(/ {2,}/g, " ").trim().slice(0, TURN_MAX_CHARS);
}

/** The last exchanges as alternating turns, within HISTORY_MAX_TURNS. */
export function historyOf(exchanges: readonly Exchange[]): Turn[] {
  return exchanges
    .filter((exchange) => assistantTurn(exchange.answer) !== "")
    .slice(-(HISTORY_MAX_TURNS / 2))
    .flatMap((exchange) => [
      { role: "user" as const, text: exchange.question },
      { role: "assistant" as const, text: assistantTurn(exchange.answer) },
    ]);
}
