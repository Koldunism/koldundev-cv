import "server-only";
import { UpstreamError } from "@/shared/errors/domain-errors";
import type { GatewayResult, JobFitGateway } from "../application/ports";
import type { AssessmentDraft } from "../domain/fit-assessment";

/**
 * Scripted Job Fit for the E2E runner (`E2E=1`, never in production): the browser talks to the
 * real `/api/job-fit` route; only the paid LLM is replaced, and a marker in the text picks the
 * scenario. Quotes are real CV text, except the one the server must reject.
 */
export const JOB_FIT_E2E_MARKERS = {
  notJobDescription: "[e2e:not-a-jd]",
  upstream: "[e2e:upstream]",
  slow: "[e2e:slow]",
  over20: "[e2e:over20]",
} as const;

const DEFAULT_DRAFT: AssessmentDraft = {
  isJobDescription: true,
  requirements: [
    {
      requirement: "Design REST APIs used by external partners",
      status: "match",
      evidence: [{ sectionId: "exp-santander", quote: "first public APIs" }],
      note: "",
    },
    {
      requirement: "Lead and mentor a team",
      status: "match",
      // The first quote is invented: the server drops it and degrades the match to partial.
      evidence: [
        { sectionId: "exp-ubix", quote: "managed 20 engineers" },
        { sectionId: "exp-ubix", quote: "ongoing mentorship" },
      ],
      note: "",
    },
    {
      requirement: "Hands-on AWS experience",
      status: "partial",
      evidence: [{ sectionId: "exp-ubix", quote: "Leads the move from on-premise servers to AWS" }],
      note: "The AWS migration is still in progress.",
    },
    { requirement: "Kubernetes in production", status: "gap", evidence: [], note: "" },
  ],
  moreRequirementsThanListed: false,
};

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

export class ScriptedJobFitGateway implements JobFitGateway {
  async assess({
    jobDescription,
    signal,
  }: {
    jobDescription: string;
    signal: AbortSignal;
  }): Promise<GatewayResult> {
    const has = (marker: string) => jobDescription.includes(marker);
    if (has(JOB_FIT_E2E_MARKERS.upstream)) throw new UpstreamError("scripted");
    // Longer than the 20 s "Taking longer than usual…" notice, so [Cancel] can abort it.
    if (has(JOB_FIT_E2E_MARKERS.slow)) await sleep(30_000, signal);
    if (has(JOB_FIT_E2E_MARKERS.notJobDescription)) {
      return {
        kind: "assessment",
        draft: { isJobDescription: false, requirements: [], moreRequirementsThanListed: false },
        model: "scripted",
      };
    }
    if (has(JOB_FIT_E2E_MARKERS.over20)) {
      const requirements = Array.from({ length: 22 }, (_, i) => ({
        requirement: `Scripted requirement ${i + 1}`,
        status: "gap",
        evidence: [],
        note: "",
      }));
      return {
        kind: "assessment",
        draft: { isJobDescription: true, requirements, moreRequirementsThanListed: true },
        model: "scripted",
      };
    }
    return { kind: "assessment", draft: DEFAULT_DRAFT, model: "scripted" };
  }
}
