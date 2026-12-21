import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Questions asked in "Ask my CV" (US-04), kept at most 90 days. No IP and no visitor
 * identifier: a row cannot be linked to a person (ADR-006).
 */
export const askQuestions = pgTable(
  "ask_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    question: text("question").notNull(),
    refused: boolean("refused").notNull(),
    citationsCount: integer("citations_count").notNull(),
    latencyMs: integer("latency_ms").notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ask_questions_created_at_idx").on(table.createdAt),
    check("ask_questions_question_length", sql`char_length(${table.question}) between 1 and 500`),
    check("ask_questions_citations_count", sql`${table.citationsCount} >= 0`),
    check("ask_questions_latency_ms", sql`${table.latencyMs} >= 0`),
    check("ask_questions_model_length", sql`char_length(${table.model}) between 1 and 64`),
  ],
);
