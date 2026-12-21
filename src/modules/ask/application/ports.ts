import type { Turn } from "@/shared/contracts/ask";

/** What the LLM adapter streams back, already stripped of SDK types. */
export type LlmChunk =
  | { kind: "text"; text: string }
  | { kind: "citation"; documentTitle: string | null }
  /** The provider's safety classifiers declined (stop_reason "refusal"). */
  | { kind: "refusal" }
  | { kind: "end" };

export interface LlmGateway {
  /** Throws `UpstreamError` when the provider fails; stops when `signal` aborts. */
  streamAnswer(input: {
    question: string;
    history: readonly Turn[];
    signal: AbortSignal;
  }): AsyncIterable<LlmChunk>;
}

export type {
  ConsumeResult,
  Feature,
  RateLimiter,
} from "@/modules/rate-limit/application/rate-limiter";

export type QuestionLogEntry = {
  question: string;
  answerChars: number;
  citationsCount: number;
  refused: boolean;
  latencyMs: number;
  /** `false` when the visitor aborted or the provider failed: no `done` was sent. */
  completed: boolean;
};

export interface QuestionLog {
  record(entry: QuestionLogEntry): Promise<void>;
}

export interface Clock {
  now(): Date;
}
