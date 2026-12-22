import type { AnalyzeJobFit } from "@/modules/job-fit/application/analyze-job-fit";
import { JobFitRequestSchema } from "@/shared/contracts/job-fit";
import { type DomainError, RateLimitedError, toHttpStatus } from "@/shared/errors/domain-errors";
import {
  allowedOriginFromEnv,
  assertSameOriginJsonPost,
  clientIp,
} from "@/shared/http/request-guard";

/** A 6 000-character description is far below this; anything above is not a paste (US-01 §2). */
export const MAX_BODY_BYTES = 32_768;

type Deps = {
  getAnalyzeJobFit: () => Pick<AnalyzeJobFit, "execute">;
  env: Record<string, string | undefined>;
};

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(error: DomainError): Response {
  if (error instanceof RateLimitedError) {
    return Response.json(
      { code: error.code, retryAfterSec: error.retryAfterSec },
      {
        status: toHttpStatus(error.code),
        headers: { ...NO_STORE, "Retry-After": String(error.retryAfterSec) },
      },
    );
  }
  return Response.json(
    { code: error.code },
    { status: toHttpStatus(error.code), headers: NO_STORE },
  );
}

/**
 * `POST /api/job-fit`, in this order: method, origin (403, before anything is counted), content
 * type, size, JSON and schema (400) — then the use case, whose typed errors become their HTTP
 * status. A visitor who disconnects aborts the LLM call. The job description is never logged.
 */
export function createJobFitHandler({ getAnalyzeJobFit, env }: Deps) {
  return async function handleJobFit(request: Request): Promise<Response> {
    const allowedOrigin = allowedOriginFromEnv(env);
    if (!allowedOrigin) return Response.json({ code: "FORBIDDEN_ORIGIN" }, { status: 403 });

    const guard = await assertSameOriginJsonPost(request, {
      maxBytes: MAX_BODY_BYTES,
      allowedOrigin,
    });
    if (!guard.ok) return guard.response;

    const parsed = JobFitRequestSchema.safeParse(guard.body);
    if (!parsed.success) {
      return Response.json({ code: "VALIDATION_ERROR" }, { status: 400, headers: NO_STORE });
    }

    const abort = new AbortController();
    const onDisconnect = () => abort.abort(request.signal.reason);
    request.signal.addEventListener("abort", onDisconnect, { once: true });
    try {
      const outcome = await getAnalyzeJobFit().execute(parsed.data, {
        ip: clientIp(request.headers),
        signal: abort.signal,
      });
      if (!outcome.ok) return errorResponse(outcome.error);
      return Response.json(outcome.response, { status: 200, headers: NO_STORE });
    } catch (error) {
      // Configuration or database failure: fail closed, without details.
      console.error("job-fit: request failed", error instanceof Error ? error.name : "unknown");
      return Response.json({ code: "UPSTREAM_ERROR" }, { status: 502, headers: NO_STORE });
    } finally {
      request.signal.removeEventListener("abort", onDisconnect);
    }
  };
}
