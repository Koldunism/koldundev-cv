import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/shared/db/client";
import { openTestDb } from "@/shared/db/test-db";
import type { QuestionLogEntry } from "../application/ports";
import { DrizzleQuestionLog } from "./drizzle-question-log";
import { askQuestions } from "./schema";

let db: Db;
let closePool: () => Promise<void>;
const NOW = new Date("2026-12-21T10:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

const entry: QuestionLogEntry = {
  question: "Has he led engineering teams?",
  answerChars: 120,
  citationsCount: 2,
  refused: false,
  latencyMs: 1234.6,
  completed: true,
  model: null,
};

function log() {
  return new DrizzleQuestionLog({ db, requestedModel: "claude-opus-5-5", now: () => NOW });
}

beforeAll(async () => {
  const handle = await openTestDb();
  db = handle.db;
  closePool = () => handle.pool.end();
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE ${askQuestions}`);
});

afterAll(async () => {
  await closePool();
});

describe("DrizzleQuestionLog", () => {
  it("stores a completed answer with the US-04 fields and nothing about the visitor", async () => {
    await log().record(entry);
    const rows = await db.select().from(askQuestions);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      question: entry.question,
      refused: false,
      citationsCount: 2,
      latencyMs: 1235,
      model: "claude-opus-5-5",
      createdAt: NOW,
    });
    expect(Object.keys(rows[0] ?? {}).sort()).toEqual(
      ["citationsCount", "createdAt", "id", "latencyMs", "model", "question", "refused"].sort(),
    );
  });

  it("stores the model that actually answered after a server-side fallback", async () => {
    await log().record({ ...entry, model: "claude-opus-4-8" });
    const rows = await db.select({ model: askQuestions.model }).from(askQuestions);
    expect(rows).toEqual([{ model: "claude-opus-4-8" }]);
  });

  it("does not store an aborted or failed answer", async () => {
    await log().record({ ...entry, completed: false });
    expect(await db.select().from(askQuestions)).toHaveLength(0);
  });

  it("deletes rows older than 90 days on insert and keeps the younger ones", async () => {
    const seed = { refused: false, citationsCount: 0, latencyMs: 10, model: "m" };
    await db.insert(askQuestions).values([
      { ...seed, question: "old", createdAt: daysAgo(91) },
      { ...seed, question: "recent", createdAt: daysAgo(89) },
    ]);
    await log().record(entry);
    const questions = (await db.select({ q: askQuestions.question }).from(askQuestions)).map(
      (row) => row.q,
    );
    expect(questions.sort()).toEqual([entry.question, "recent"].sort());
  });

  it("rejects a question longer than 500 characters", async () => {
    await expect(log().record({ ...entry, question: "x".repeat(501) })).rejects.toThrow();
  });
});
