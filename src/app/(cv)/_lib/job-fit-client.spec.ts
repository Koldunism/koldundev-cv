import { describe, expect, it } from "vitest";
import { requestJobFit } from "./job-fit-client";

const RESPONSE = {
  requirements: [{ requirement: "Go", status: "gap", evidence: [] }],
  summary: { total: 1, matched: 0, partial: 0, gap: 1 },
  truncated: false,
  latencyMs: 900,
};

function fetchReturning(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { fetcher, calls };
}

describe("requestJobFit", () => {
  it("posts the text as JSON and returns the validated response", async () => {
    const { fetcher, calls } = fetchReturning(200, RESPONSE);
    const signal = new AbortController().signal;
    await expect(requestJobFit("text", signal, fetcher)).resolves.toEqual({
      kind: "ok",
      response: RESPONSE,
    });
    expect(calls[0]?.url).toBe("/api/job-fit");
    expect(calls[0]?.init).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobDescription: "text" }),
      signal,
    });
  });

  it("returns the error code and the retry delay of a 429", async () => {
    const { fetcher } = fetchReturning(429, { code: "RATE_LIMITED", retryAfterSec: 65 });
    await expect(requestJobFit("t", new AbortController().signal, fetcher)).resolves.toEqual({
      kind: "error",
      code: "RATE_LIMITED",
      retryAfterSec: 65,
    });
  });

  it("treats an unreadable or inconsistent answer as an upstream error", async () => {
    for (const [status, body] of [
      [200, { requirements: [] }],
      [500, "<html>"],
      [502, { code: "TEAPOT" }],
    ] as const) {
      const { fetcher } = fetchReturning(status, body);
      await expect(requestJobFit("t", new AbortController().signal, fetcher)).resolves.toEqual({
        kind: "error",
        code: "UPSTREAM_ERROR",
      });
    }
  });

  it("treats a network failure as an upstream error, but rethrows an abort", async () => {
    const offline = async () => {
      throw new TypeError("Failed to fetch");
    };
    await expect(requestJobFit("t", new AbortController().signal, offline)).resolves.toEqual({
      kind: "error",
      code: "UPSTREAM_ERROR",
    });

    const controller = new AbortController();
    controller.abort();
    const aborted = async () => {
      throw new DOMException("aborted", "AbortError");
    };
    await expect(requestJobFit("t", controller.signal, aborted)).rejects.toHaveProperty(
      "name",
      "AbortError",
    );
  });
});
