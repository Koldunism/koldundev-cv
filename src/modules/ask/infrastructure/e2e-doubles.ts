import "server-only";
import {
  BudgetExhaustedError,
  RateLimitedError,
  UpstreamError,
} from "@/shared/errors/domain-errors";
import type { ConsumeResult, LlmChunk, LlmGateway, RateLimiter } from "../application/ports";

/**
 * Test doubles wired only when the E2E runner sets `E2E=1` (never in production). The browser
 * talks to the real `/api/ask` route; only the paid LLM and the database are replaced, and a
 * marker in the question picks the scenario.
 */
export const E2E_MARKERS = {
  refusal: "[e2e:refusal]",
  upstream: "[e2e:upstream]",
  midstreamError: "[e2e:midstream-error]",
  slow: "[e2e:slow]",
  html: "[e2e:html]",
} as const;

/** Visitor IPs (TEST-NET-2) that make the scripted limiter answer 429 or 503. */
export const E2E_IPS = { rateLimited: "198.51.100.29", budget: "198.51.100.53" } as const;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

export class ScriptedLlmGateway implements LlmGateway {
  constructor(private readonly citeTitle: string) {}

  async *streamAnswer({
    question,
    signal,
  }: {
    question: string;
    signal: AbortSignal;
  }): AsyncGenerator<LlmChunk> {
    if (question.includes(E2E_MARKERS.upstream)) throw new UpstreamError("scripted");
    if (question.includes(E2E_MARKERS.refusal)) {
      yield { kind: "refusal" };
      yield { kind: "end" };
      return;
    }
    if (question.includes(E2E_MARKERS.html)) {
      yield { kind: "text", text: '<img src=x onerror="window.__xss=1"> stays text.' };
      yield { kind: "end" };
      return;
    }
    if (question.includes(E2E_MARKERS.slow)) {
      // Long enough for the 8 s "Still thinking…" notice and for [Stop] to abort it.
      await sleep(20_000, signal);
    }
    yield { kind: "text", text: "Scripted answer: he leads " };
    await sleep(50, signal);
    yield { kind: "text", text: "a team of developers." };
    if (question.includes(E2E_MARKERS.midstreamError)) throw new UpstreamError("scripted");
    yield { kind: "citation", documentTitle: this.citeTitle };
    yield { kind: "end" };
  }
}

export class ScriptedRateLimiter implements RateLimiter {
  async consume({ ip }: { ip: string | null }): Promise<ConsumeResult> {
    if (ip === E2E_IPS.rateLimited) return { ok: false, error: new RateLimitedError(65) };
    if (ip === E2E_IPS.budget) return { ok: false, error: new BudgetExhaustedError() };
    return { ok: true };
  }
}
