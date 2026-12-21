import type { AskQuestion } from "@/modules/ask/application/ask-question";
import { AskRequestSchema, type AskStreamEvent } from "@/shared/contracts/ask";
import { toHttpStatus } from "@/shared/errors/domain-errors";
import { allowedOriginFromEnv, assertSameOriginJsonPost } from "@/shared/http/request-guard";

export const MAX_BODY_BYTES = 32_768;

type Deps = {
  getAskQuestion: () => Pick<AskQuestion, "execute">;
  env: Record<string, string | undefined>;
  /** Keeps the function alive after the response for work that must not delay it (`after`). */
  waitUntil?: (task: Promise<unknown>) => void;
};

const isTerminal = (event: AskStreamEvent) => event.type === "done" || event.type === "error";

/** First address of `x-forwarded-for` (set by the platform); `null` when absent. */
export function clientIp(headers: Headers): string | null {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first ? first : null;
}

function errorResponse(event: Extract<AskStreamEvent, { type: "error" }>): Response {
  const headers: Record<string, string> = {};
  if (event.retryAfterSec !== undefined) headers["Retry-After"] = String(event.retryAfterSec);
  const body =
    event.retryAfterSec === undefined
      ? { code: event.code }
      : { code: event.code, retryAfterSec: event.retryAfterSec };
  return Response.json(body, { status: toHttpStatus(event.code), headers });
}

/**
 * `POST /api/ask`, in this order: method, origin (403, before anything is counted), content type,
 * size, JSON and schema (400) — then the use case. When its first event is an error (rate limit,
 * budget, provider down before the first token) the answer is a plain JSON error with its HTTP
 * status; otherwise the events stream as NDJSON. A visitor who disconnects aborts the LLM call.
 */
export function createAskHandler({ getAskQuestion, env, waitUntil }: Deps) {
  return async function handleAsk(request: Request): Promise<Response> {
    const allowedOrigin = allowedOriginFromEnv(env);
    if (!allowedOrigin) return Response.json({ code: "FORBIDDEN_ORIGIN" }, { status: 403 });

    const guard = await assertSameOriginJsonPost(request, {
      maxBytes: MAX_BODY_BYTES,
      allowedOrigin,
    });
    if (!guard.ok) return guard.response;

    const parsed = AskRequestSchema.safeParse(guard.body);
    if (!parsed.success) return Response.json({ code: "VALIDATION_ERROR" }, { status: 400 });

    const abort = new AbortController();
    const onDisconnect = () => abort.abort(request.signal.reason);
    request.signal.addEventListener("abort", onDisconnect, { once: true });

    let events: AsyncGenerator<AskStreamEvent>;
    let first: IteratorResult<AskStreamEvent>;
    try {
      events = getAskQuestion().execute(parsed.data, {
        ip: clientIp(request.headers),
        signal: abort.signal,
      });
      first = await events.next();
    } catch (error) {
      // Configuration or database failure before any answer: fail closed, without details.
      console.error("ask: request failed", error instanceof Error ? error.name : "unknown");
      return Response.json({ code: "UPSTREAM_ERROR" }, { status: 502 });
    }
    if (first.done) return Response.json({ code: "UPSTREAM_ERROR" }, { status: 502 });
    if (first.value.type === "error") {
      await events.return(undefined);
      return errorResponse(first.value);
    }

    // The use case logs the question after its last event. The response closes on that event
    // and the rest of the generator (the log) runs under waitUntil, registered here while the
    // request scope is still active.
    let finish = () => {};
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    waitUntil?.(finished);
    const drain = async () => {
      try {
        while (!(await events.next()).done) {
          // Nothing follows a terminal event; keep pulling until the generator returns.
        }
      } catch (error) {
        console.error("ask: finishing failed", error instanceof Error ? error.name : "unknown");
      } finally {
        request.signal.removeEventListener("abort", onDisconnect);
        finish();
      }
    };

    const encoder = new TextEncoder();
    const line = (event: AskStreamEvent) => encoder.encode(`${JSON.stringify(event)}\n`);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(line(first.value));
      },
      async pull(controller) {
        const next = await events.next();
        if (next.done) {
          request.signal.removeEventListener("abort", onDisconnect);
          controller.close();
          finish();
        } else if (isTerminal(next.value)) {
          controller.enqueue(line(next.value));
          controller.close();
          void drain();
        } else {
          controller.enqueue(line(next.value));
        }
      },
      async cancel(reason) {
        abort.abort(reason);
        try {
          await events.return(undefined);
        } finally {
          finish();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
