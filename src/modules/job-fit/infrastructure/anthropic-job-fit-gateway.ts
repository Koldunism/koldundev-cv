import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { UpstreamError } from "@/shared/errors/domain-errors";
import type { GatewayResult, JobFitGateway } from "../application/ports";
import type { AssessmentDraft, CitableSection } from "../domain/fit-assessment";

export const JOB_FIT_MODEL = "claude-opus-5-5";
/** ADR-005 §4; thinking counts against it, so effort stays low. */
const MAX_TOKENS = 4096;
/** Under the route's `maxDuration` (60 s), the one retry included. */
const DEADLINE_MS = 50_000;
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

type CreateParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

/** The slice of the SDK this adapter uses (`client.beta.messages.create`), so tests can fake it. */
export type MessagesCreator = {
  create(
    params: CreateParams,
    options: { signal: AbortSignal; maxRetries: number },
  ): PromiseLike<Anthropic.Beta.Messages.BetaMessage>;
};

type Deps = { client: MessagesCreator; sections: readonly CitableSection[]; system: string };

/** Structured Outputs cannot cap lengths or counts: the server checks those (US-01 §2, US-02). */
function outputSchema(sectionIds: readonly string[]): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    required: ["isJobDescription", "requirements", "moreRequirementsThanListed"],
    properties: {
      isJobDescription: { type: "boolean" },
      requirements: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["requirement", "status", "evidence", "note"],
          properties: {
            requirement: { type: "string" },
            status: { type: "string", enum: ["match", "partial", "gap"] },
            evidence: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["sectionId", "quote"],
                properties: {
                  sectionId: { type: "string", enum: [...sectionIds] },
                  quote: { type: "string" },
                },
              },
            },
            note: { type: "string" },
          },
        },
      },
      moreRequirementsThanListed: { type: "boolean" },
    },
  };
}

/** What the model returns, read leniently: `assessFit` decides what is shown. */
const DraftSchema = z.object({
  isJobDescription: z.boolean(),
  requirements: z.array(
    z.object({
      requirement: z.string(),
      status: z.string(),
      evidence: z.array(z.object({ sectionId: z.string(), quote: z.string() })),
      note: z.string().optional().default(""),
    }),
  ),
  moreRequirementsThanListed: z.boolean().optional().default(false),
});

function cvAsSections(sections: readonly CitableSection[]): string {
  return sections
    .map(
      (section) =>
        `<section id="${section.sectionId}" label="${section.label}">\n${section.text}\n</section>`,
    )
    .join("\n");
}

const SMUGGLED_TAG = /<\s*\/?\s*job_description\b[^>]*>/gi;

/**
 * The job description may not close or reopen its own tags (prompt smuggling). Stripped until
 * nothing changes, so a tag rebuilt from the pieces of a nested one does not survive.
 */
function wrapJobDescription(text: string): string {
  let clean = text;
  for (let previous = ""; previous !== clean; ) {
    previous = clean;
    clean = clean.replace(SMUGGLED_TAG, "");
  }
  return `<job_description>\n${clean}\n</job_description>`;
}

/**
 * Claude adapter for Job Fit (ADR-004 §3): Opus 5.5 at low effort with Structured Outputs, the CV
 * as a cached prefix of sections and server-side fallbacks for refusals. The job description only
 * goes in the user turn, wrapped in its tags.
 */
export class AnthropicJobFitGateway implements JobFitGateway {
  private readonly cv: string;
  private readonly schema: Record<string, unknown>;

  constructor(private readonly deps: Deps) {
    this.cv = cvAsSections(deps.sections);
    this.schema = outputSchema(deps.sections.map((section) => section.sectionId));
  }

  buildRequest(jobDescription: string): CreateParams {
    return {
      model: JOB_FIT_MODEL,
      max_tokens: MAX_TOKENS,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: this.schema } },
      system: this.deps.system,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: this.cv, cache_control: { type: "ephemeral" } },
            { type: "text", text: wrapJobDescription(jobDescription) },
          ],
        },
      ],
    };
  }

  async assess(input: { jobDescription: string; signal: AbortSignal }): Promise<GatewayResult> {
    const signal = AbortSignal.any([input.signal, AbortSignal.timeout(DEADLINE_MS)]);
    let response: Anthropic.Beta.Messages.BetaMessage;
    try {
      response = await this.deps.client.create(this.buildRequest(input.jobDescription), {
        signal,
        maxRetries: 1,
      });
    } catch (error) {
      // The visitor left: let the abort propagate as is. Anything else is the provider failing.
      if (input.signal.aborted) throw error;
      throw new UpstreamError(error instanceof Error ? error.name : "Upstream failure");
    }

    if (response.stop_reason === "refusal") return { kind: "refusal" };
    // Parse only a finished answer: a cut-off one does not follow the schema.
    if (response.stop_reason !== "end_turn") throw new UpstreamError("Unfinished answer");

    const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : []));
    let draft: AssessmentDraft;
    try {
      draft = DraftSchema.parse(JSON.parse(text.join("")));
    } catch {
      throw new UpstreamError("Invalid output");
    }
    return { kind: "assessment", draft, model: response.model };
  }
}
