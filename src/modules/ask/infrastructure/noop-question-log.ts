import type { QuestionLog } from "../application/ports";

/** Used where nothing must be stored (E2E and the eval runner). */
export class NoopQuestionLog implements QuestionLog {
  async record(): Promise<void> {}
}
