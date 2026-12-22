import {
  JobFitErrorSchema,
  type JobFitResponse,
  JobFitResponseSchema,
} from "@/shared/contracts/job-fit";
import type { DomainErrorCode } from "@/shared/errors/domain-errors";

export type JobFitResult =
  | { kind: "ok"; response: JobFitResponse }
  | { kind: "error"; code: DomainErrorCode; retryAfterSec?: number };

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

const UPSTREAM: JobFitResult = { kind: "error", code: "UPSTREAM_ERROR" };

/**
 * `POST /api/job-fit`. Both answers are validated with the shared contract: anything the client
 * cannot read is "the analysis failed". Cancel aborts the request and the abort propagates.
 */
export async function requestJobFit(
  jobDescription: string,
  signal: AbortSignal,
  fetcher: Fetcher = (url, init) => fetch(url, init),
): Promise<JobFitResult> {
  let response: Response;
  try {
    response = await fetcher("/api/job-fit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobDescription }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    return UPSTREAM;
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return UPSTREAM;
  }

  if (response.ok) {
    const parsed = JobFitResponseSchema.safeParse(body);
    return parsed.success ? { kind: "ok", response: parsed.data } : UPSTREAM;
  }
  const error = JobFitErrorSchema.safeParse(body);
  if (!error.success) return UPSTREAM;
  return error.data.retryAfterSec === undefined
    ? { kind: "error", code: error.data.code }
    : { kind: "error", code: error.data.code, retryAfterSec: error.data.retryAfterSec };
}
