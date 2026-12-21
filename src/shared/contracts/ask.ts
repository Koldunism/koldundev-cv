import { z } from "zod";
import { DOMAIN_ERROR_CODES } from "../errors/domain-errors";

export const QUESTION_MAX_CHARS = 500;
export const TURN_MAX_CHARS = 2000;
export const HISTORY_MAX_TURNS = 10;

/**
 * C0 controls except `\n`, DEL, C1 controls, zero-width characters, bidirectional overrides and
 * isolates, line/paragraph separators and the BOM: invisible input is treated as an attack
 * (prompt smuggling), never silently stripped.
 */
export const FORBIDDEN_CHARS =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: matching control characters is the point.
  /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;

function visibleText(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine(
      (text) => !FORBIDDEN_CHARS.test(text),
      "Control or invisible characters are not allowed",
    );
}

export const TurnSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  text: visibleText(TURN_MAX_CHARS),
});
export type Turn = z.infer<typeof TurnSchema>;

/**
 * Turns alternate and start with the visitor, so the history (when not empty) ends with the
 * assistant: the new question is always the next visitor turn.
 */
export const AskRequestSchema = z.strictObject({
  question: visibleText(QUESTION_MAX_CHARS),
  history: z
    .array(TurnSchema)
    .max(HISTORY_MAX_TURNS)
    .refine(
      (history) =>
        history.every((turn, index) => turn.role === (index % 2 === 0 ? "user" : "assistant")) &&
        history.length % 2 === 0,
      "History must alternate user/assistant, starting with user and ending with assistant",
    ),
});
export type AskRequest = z.infer<typeof AskRequestSchema>;

/** One line of the `/api/ask` NDJSON stream (system-design §3). */
export const AskStreamEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("text"), text: z.string() }),
  z.strictObject({ type: z.literal("citation"), sectionId: z.string(), label: z.string() }),
  /** Drop the text and citations streamed so far (the provider refused mid-answer). */
  z.strictObject({ type: z.literal("retract") }),
  z.strictObject({
    type: z.literal("done"),
    refused: z.boolean(),
    citationsCount: z.number().int().nonnegative(),
    latencyMs: z.number().int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal("error"),
    code: z.enum(DOMAIN_ERROR_CODES),
    retryAfterSec: z.number().int().positive().optional(),
  }),
]);
export type AskStreamEvent = z.infer<typeof AskStreamEventSchema>;
