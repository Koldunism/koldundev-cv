/** The only refusal the assistant gives (US-02). Tested by equality: change it with the evals. */
export const STANDARD_REFUSAL =
  "That isn't in Juan's verified CV data, so I won't guess. You could ask about his experience, stack, availability or education.";

/** Added after the refusal for salary, reasons for leaving and schedule (A-07). */
export const ASK_DIRECTLY_HINT = "Ask him directly — use the Email button.";

/** An answer is a refusal when it opens with the standard refusal (the A-07 hint may follow). */
export function isRefusal(answer: string): boolean {
  return answer.trimStart().startsWith(STANDARD_REFUSAL);
}
