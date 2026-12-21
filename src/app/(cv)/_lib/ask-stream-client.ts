import { type AskRequest, type AskStreamEvent, AskStreamEventSchema } from "@/shared/contracts/ask";
import { DOMAIN_ERROR_CODES, type DomainErrorCode } from "@/shared/errors/domain-errors";

const UPSTREAM: AskStreamEvent = { type: "error", code: "UPSTREAM_ERROR" };

function isErrorCode(value: unknown): value is DomainErrorCode {
  return typeof value === "string" && (DOMAIN_ERROR_CODES as readonly string[]).includes(value);
}

async function errorFrom(response: Response): Promise<AskStreamEvent> {
  try {
    const body = (await response.json()) as { code?: unknown; retryAfterSec?: unknown };
    if (!isErrorCode(body.code)) return UPSTREAM;
    const retryAfterSec =
      typeof body.retryAfterSec === "number"
        ? body.retryAfterSec
        : Number(response.headers.get("Retry-After")) || undefined;
    return retryAfterSec
      ? { type: "error", code: body.code, retryAfterSec }
      : {
          type: "error",
          code: body.code,
        };
  } catch {
    return UPSTREAM;
  }
}

function parseLine(line: string): AskStreamEvent | null {
  try {
    const parsed = AskStreamEventSchema.safeParse(JSON.parse(line));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Client of `POST /api/ask`. Yields the NDJSON events; any failure the visitor can retry (HTTP
 * error, network down, a line that is not a valid event, a stream that ends without `done`)
 * becomes one `error` event. An abort (Stop, panel closed) is rethrown so the caller can tell it
 * apart from a failure.
 */
export async function* askStream(
  request: AskRequest,
  options: { signal: AbortSignal; fetchImpl?: typeof fetch },
): AsyncGenerator<AskStreamEvent> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: options.signal,
    });
  } catch (error) {
    if (isAbort(error)) throw error;
    yield UPSTREAM;
    return;
  }

  if (!response.ok || !response.body) {
    yield await errorFrom(response);
    return;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
        if (line === "") continue;
        const event = parseLine(line);
        if (event === null) {
          yield UPSTREAM;
          return;
        }
        yield event;
        if (event.type === "done" || event.type === "error") return;
      }
    }
  } catch (error) {
    if (isAbort(error) || options.signal.aborted) throw error;
  } finally {
    // Done with the body (or gone): free the connection instead of waiting for the server.
    reader.cancel().catch(() => {});
  }
  // The stream ended without `done`: the answer is incomplete.
  yield UPSTREAM;
}
