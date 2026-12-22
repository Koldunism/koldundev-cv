import { describe, expect, it } from "vitest";
import type { JobFitOutcome } from "@/modules/job-fit/application/analyze-job-fit";
import {
  BudgetExhaustedError,
  NotAJobDescriptionError,
  RateLimitedError,
  UpstreamError,
} from "@/shared/errors/domain-errors";
import { createJobFitHandler, MAX_BODY_BYTES } from "./handle-job-fit";

const SITE = "https://cv.example.com";
const JD = `Senior Backend Engineer. ${"Node.js, TypeScript and PostgreSQL. ".repeat(8)}`;

const OK: JobFitOutcome = {
  ok: true,
  response: {
    requirements: [{ requirement: "Go", status: "gap", evidence: [] }],
    summary: { total: 1, matched: 0, partial: 0, gap: 1 },
    truncated: false,
    latencyMs: 900,
  },
};

function setup(outcome: JobFitOutcome | Error = OK) {
  const calls: { jobDescription: string; ip: string | null; signal: AbortSignal }[] = [];
  const handler = createJobFitHandler({
    getAnalyzeJobFit: () => ({
      async execute(request, context) {
        calls.push({ jobDescription: request.jobDescription, ...context });
        if (outcome instanceof Error) throw outcome;
        return outcome;
      },
    }),
    env: { SITE_URL: SITE },
  });
  return { handler, calls };
}

function post(body: unknown, init: { origin?: string; type?: string; raw?: string } = {}) {
  return new Request(`${SITE}/api/job-fit`, {
    method: "POST",
    headers: {
      origin: init.origin ?? SITE,
      "content-type": init.type ?? "application/json",
      "x-forwarded-for": "203.0.113.7, 10.0.0.1",
    },
    body: init.raw ?? JSON.stringify(body),
  });
}

describe("POST /api/job-fit", () => {
  it("answers 200 with the validated JobFitResponse and the visitor's IP to the use case", async () => {
    const { handler, calls } = setup();
    const response = await handler(post({ jobDescription: JD }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(OK.ok && OK.response);
    expect(calls[0]?.ip).toBe("203.0.113.7");
  });

  it("rejects another origin (403), another content type (415) and a big body (413) before the use case", async () => {
    const { handler, calls } = setup();
    expect(
      (await handler(post({ jobDescription: JD }, { origin: "https://evil.example" }))).status,
    ).toBe(403);
    expect((await handler(post({ jobDescription: JD }, { type: "text/plain" }))).status).toBe(415);
    const big = JSON.stringify({ jobDescription: "a".repeat(MAX_BODY_BYTES) });
    expect((await handler(post(null, { raw: big }))).status).toBe(413);
    expect(calls).toHaveLength(0);
  });

  it("answers 400 VALIDATION_ERROR for a too short or too long text (US-01 #2)", async () => {
    const { handler, calls } = setup();
    for (const jobDescription of ["a".repeat(150), "a".repeat(6001)]) {
      const response = await handler(post({ jobDescription }));
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ code: "VALIDATION_ERROR" });
    }
    expect(calls).toHaveLength(0);
  });

  it("maps the use case errors to their status (US-01 #3, #4, §4)", async () => {
    const cases: [Error, number, Record<string, unknown>][] = [
      [new NotAJobDescriptionError("x"), 422, { code: "NOT_A_JOB_DESCRIPTION" }],
      [new UpstreamError("x"), 502, { code: "UPSTREAM_ERROR" }],
      [new RateLimitedError(65), 429, { code: "RATE_LIMITED", retryAfterSec: 65 }],
      [new BudgetExhaustedError(), 503, { code: "BUDGET_EXHAUSTED" }],
    ];
    for (const [error, status, body] of cases) {
      const { handler } = setup({ ok: false, error: error as never });
      const response = await handler(post({ jobDescription: JD }));
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual(body);
      if (status === 429) expect(response.headers.get("retry-after")).toBe("65");
    }
  });

  it("fails closed with 502 when the use case cannot be built", async () => {
    const { handler } = setup(new Error("RATE_LIMIT_SECRET missing"));
    const response = await handler(post({ jobDescription: JD }));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ code: "UPSTREAM_ERROR" });
  });

  it("aborts the analysis when the visitor disconnects", async () => {
    let seen: AbortSignal | undefined;
    const handler = createJobFitHandler({
      getAnalyzeJobFit: () => ({
        execute: (_request, { signal }) =>
          new Promise<JobFitOutcome>((resolve) => {
            seen = signal;
            signal.addEventListener("abort", () =>
              resolve({ ok: false, error: new UpstreamError("aborted") }),
            );
          }),
      }),
      env: { SITE_URL: SITE },
    });
    const controller = new AbortController();
    const pending = handler(
      new Request(post({ jobDescription: JD }), { signal: controller.signal }),
    );
    await expect.poll(() => seen).toBeDefined();
    controller.abort();
    expect((await pending).status).toBe(502);
    expect(seen?.aborted).toBe(true);
  });
});
