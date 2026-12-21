import { describe, expect, it } from "vitest";
import type { AskStreamEvent } from "@/shared/contracts/ask";
import { askStream } from "./ask-stream-client";

const body = { question: "Has he led engineering teams?", history: [] };

function ndjsonResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { status, headers: { "content-type": "application/x-ndjson" } });
}

async function collect(fetchImpl: typeof fetch, signal = new AbortController().signal) {
  const events: AskStreamEvent[] = [];
  for await (const event of askStream(body, { signal, fetchImpl })) events.push(event);
  return events;
}

describe("askStream", () => {
  it("posts the question as JSON to /api/ask with the caller's signal", async () => {
    let seen: { url: string; init: RequestInit | undefined } | null = null;
    const controller = new AbortController();
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      seen = { url, init };
      return ndjsonResponse(['{"type":"done","refused":false,"citationsCount":0,"latencyMs":5}\n']);
    }) as typeof fetch;
    await collect(fetchImpl, controller.signal);
    expect(seen).toMatchObject({
      url: "/api/ask",
      init: { method: "POST", body: JSON.stringify(body), signal: controller.signal },
    });
  });

  it("parses lines split across chunks", async () => {
    const events = await collect((async () =>
      ndjsonResponse([
        '{"type":"text","text":"He le',
        'ads a team."}\n{"type":"citation","sectionId":"exp-ubix","label":"§1.1 UBIX"}\n',
        '{"type":"done","refused":false,"citationsCount":1,"latencyMs":900}\n',
      ])) as typeof fetch);
    expect(events).toEqual([
      { type: "text", text: "He leads a team." },
      { type: "citation", sectionId: "exp-ubix", label: "§1.1 UBIX" },
      { type: "done", refused: false, citationsCount: 1, latencyMs: 900 },
    ]);
  });

  it("turns a JSON error response into an error event, with Retry-After", async () => {
    const events = await collect((async () =>
      Response.json(
        { code: "RATE_LIMITED", retryAfterSec: 65 },
        { status: 429, headers: { "Retry-After": "65" } },
      )) as typeof fetch);
    expect(events).toEqual([{ type: "error", code: "RATE_LIMITED", retryAfterSec: 65 }]);
  });

  it("reports an unreadable error body, a bad line or a cut stream as UPSTREAM_ERROR", async () => {
    const html = await collect(
      (async () => new Response("<html>", { status: 500 })) as typeof fetch,
    );
    expect(html).toEqual([{ type: "error", code: "UPSTREAM_ERROR" }]);

    const badLine = await collect((async () =>
      ndjsonResponse(['{"type":"text","text":"ok"}\n', "not json\n"])) as typeof fetch);
    expect(badLine).toEqual([
      { type: "text", text: "ok" },
      { type: "error", code: "UPSTREAM_ERROR" },
    ]);

    const cut = await collect((async () =>
      ndjsonResponse(['{"type":"text","text":"half"}\n'])) as typeof fetch);
    expect(cut.at(-1)).toEqual({ type: "error", code: "UPSTREAM_ERROR" });
  });

  it("reports a network failure as UPSTREAM_ERROR", async () => {
    const events = await collect((async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch);
    expect(events).toEqual([{ type: "error", code: "UPSTREAM_ERROR" }]);
  });

  it("rethrows an abort so the caller can tell Stop from a failure", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return ndjsonResponse([]);
    }) as typeof fetch;
    await expect(collect(fetchImpl, controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
