import { describe, expect, it } from "vitest";
import { AskQuestion } from "@/modules/ask/application/ask-question";
import type {
  ConsumeResult,
  LlmChunk,
  LlmGateway,
  RateLimiter,
} from "@/modules/ask/application/ports";
import { citationIndexOf } from "@/modules/ask/domain/citation-mapper";
import { NoopQuestionLog } from "@/modules/ask/infrastructure/noop-question-log";
import {
  BudgetExhaustedError,
  RateLimitedError,
  UpstreamError,
} from "@/shared/errors/domain-errors";
import { clientIp, createAskHandler } from "./handle-ask";

const SITE = "https://cv.example.com";

class Gateway implements LlmGateway {
  calls = 0;
  constructor(private readonly script: () => AsyncGenerator<LlmChunk>) {}
  streamAnswer() {
    this.calls += 1;
    return this.script();
  }
}

class Limiter implements RateLimiter {
  calls = 0;
  ips: (string | null)[] = [];
  constructor(private readonly result: ConsumeResult = { ok: true }) {}
  async consume({ ip }: { ip: string | null }) {
    this.calls += 1;
    this.ips.push(ip);
    return this.result;
  }
}

const happy = async function* (): AsyncGenerator<LlmChunk> {
  yield { kind: "text", text: "He leads a team." };
  yield { kind: "citation", documentTitle: "exp-ubix" };
  yield { kind: "end" };
};

function setup(gateway = new Gateway(happy), limiter = new Limiter()) {
  const useCase = new AskQuestion({
    gateway,
    limiter,
    log: new NoopQuestionLog(),
    clock: { now: () => new Date() },
    index: citationIndexOf([{ title: "exp-ubix", sectionId: "exp-ubix", label: "§1.1 UBIX" }]),
  });
  const handler = createAskHandler({ getAskQuestion: () => useCase, env: { SITE_URL: SITE } });
  return { handler, gateway, limiter };
}

function ask(body: unknown, init: { origin?: string; ip?: string; raw?: string } = {}) {
  const headers = new Headers({
    origin: init.origin ?? SITE,
    "content-type": "application/json",
  });
  if (init.ip) headers.set("x-forwarded-for", init.ip);
  return new Request(`${SITE}/api/ask`, {
    method: "POST",
    headers,
    body: init.raw ?? JSON.stringify(body),
  });
}

const valid = { question: "Has he led engineering teams?", history: [] };

describe("POST /api/ask", () => {
  it("streams NDJSON and ends with done", async () => {
    const { handler, limiter } = setup();
    const response = await handler(ask(valid, { ip: "203.0.113.7, 10.0.0.1" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/x-ndjson/);
    const lines = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines[0]).toEqual({ type: "text", text: "He leads a team." });
    expect(lines[1]).toEqual({ type: "citation", sectionId: "exp-ubix", label: "§1.1 UBIX" });
    expect(lines.at(-1)).toMatchObject({ type: "done", refused: false, citationsCount: 1 });
    expect(limiter.ips).toEqual(["203.0.113.7"]);
  });

  it("closes the response on done and hands the question log to waitUntil", async () => {
    let releaseLog = () => {};
    const logWritten = new Promise<void>((resolve) => {
      releaseLog = resolve;
    });
    const useCase = new AskQuestion({
      gateway: new Gateway(happy),
      limiter: new Limiter(),
      log: { record: () => logWritten },
      clock: { now: () => new Date() },
      index: citationIndexOf([{ title: "exp-ubix", sectionId: "exp-ubix", label: "§1.1 UBIX" }]),
    });
    const pending: Promise<unknown>[] = [];
    const handler = createAskHandler({
      getAskQuestion: () => useCase,
      env: { SITE_URL: SITE },
      waitUntil: (task) => pending.push(task),
    });

    const response = await handler(ask(valid));
    // The body ends while the log is still being written.
    expect((await response.text()).trim().split("\n").at(-1)).toMatch(/"type":"done"/);
    expect(pending).toHaveLength(1);
    let settled = false;
    void pending[0]?.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    releaseLog();
    await pending[0];
    expect(settled).toBe(true);
  });

  it("rejects a 501-character question with 400 without calling the LLM", async () => {
    const { handler, gateway, limiter } = setup();
    const response = await handler(ask({ question: "a".repeat(501), history: [] }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ code: "VALIDATION_ERROR" });
    expect(gateway.calls).toBe(0);
    expect(limiter.calls).toBe(0);
  });

  it("rejects another origin with 403 before counting anything", async () => {
    const { handler, limiter } = setup();
    const response = await handler(ask(valid, { origin: "https://evil.example" }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ code: "FORBIDDEN_ORIGIN" });
    expect(limiter.calls).toBe(0);
  });

  it("answers 429 with Retry-After when the visitor is over the limit", async () => {
    const { handler, gateway } = setup(
      undefined,
      new Limiter({ ok: false, error: new RateLimitedError(65) }),
    );
    const response = await handler(ask(valid));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("65");
    expect(await response.json()).toEqual({ code: "RATE_LIMITED", retryAfterSec: 65 });
    expect(gateway.calls).toBe(0);
  });

  it("answers 503 when the daily budget is spent", async () => {
    const { handler } = setup(
      undefined,
      new Limiter({ ok: false, error: new BudgetExhaustedError() }),
    );
    const response = await handler(ask(valid));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: "BUDGET_EXHAUSTED" });
  });

  it("answers 502 when the LLM fails before the first token", async () => {
    const failing = new Gateway(async function* () {
      yield* [];
      throw new UpstreamError("down");
    });
    const { handler } = setup(failing);
    const response = await handler(ask(valid));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ code: "UPSTREAM_ERROR" });
  });

  it("answers 502 when the use case cannot even start (e.g. missing secret)", async () => {
    const handler = createAskHandler({
      getAskQuestion: () => {
        throw new Error("RATE_LIMIT_SECRET must have at least 32 characters");
      },
      env: { SITE_URL: SITE },
    });
    const response = await handler(ask(valid));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ code: "UPSTREAM_ERROR" });
  });

  it("rejects a 33 KB body with 413", async () => {
    const { handler } = setup();
    const response = await handler(ask(null, { raw: JSON.stringify({ q: "x".repeat(33_000) }) }));
    expect(response.status).toBe(413);
  });

  it("fails closed when no origin is configured", async () => {
    const useCase = setup();
    const handler = createAskHandler({
      getAskQuestion: () => {
        throw new Error("never called");
      },
      env: {},
    });
    expect((await handler(ask(valid))).status).toBe(403);
    expect(useCase.limiter.calls).toBe(0);
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for address, or null", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" }))).toBe(
      "203.0.113.7",
    );
    expect(clientIp(new Headers())).toBeNull();
  });
});
