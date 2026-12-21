import { lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/shared/db/client";
import type { QuestionLog, QuestionLogEntry } from "../application/ports";
import { askQuestions } from "./schema";

export const RETENTION_DAYS = 90;
const DAY_MS = 86_400_000;

const RowSchema = z.strictObject({
  question: z.string().min(1).max(500),
  refused: z.boolean(),
  citationsCount: z.number().int().nonnegative(),
  latencyMs: z.number().int().nonnegative(),
  model: z.string().min(1).max(64),
});

/**
 * Postgres question log (US-04). Only completed answers are stored; each insert also hard-deletes
 * whatever is older than 90 days, in the same transaction, so retention needs no cron.
 */
export class DrizzleQuestionLog implements QuestionLog {
  /** `requestedModel` is stored when the gateway did not report the model that answered. */
  constructor(private readonly deps: { db: Db; requestedModel: string; now?: () => Date }) {}

  async record(entry: QuestionLogEntry): Promise<void> {
    if (!entry.completed) return;
    const row = RowSchema.parse({
      question: entry.question,
      refused: entry.refused,
      citationsCount: entry.citationsCount,
      latencyMs: Math.round(entry.latencyMs),
      model: entry.model ?? this.deps.requestedModel,
    });
    const now = this.deps.now?.() ?? new Date();
    await this.deps.db.transaction(async (tx) => {
      await tx
        .delete(askQuestions)
        .where(lt(askQuestions.createdAt, new Date(now.getTime() - RETENTION_DAYS * DAY_MS)));
      await tx.insert(askQuestions).values({ ...row, createdAt: now });
    });
  }
}
