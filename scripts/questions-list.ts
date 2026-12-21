/**
 * `pnpm questions:list --days 7`: what interviewers asked (US-04), newest first. Owner only: it
 * reads the database with the credentials on this machine; no HTTP route exposes the table.
 * Locally it uses DATABASE_URL from .env.local; to read production, set DATABASE_URL to the Neon
 * connection string in the terminal first.
 */
import { fileURLToPath } from "node:url";
import { desc, gte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { askQuestions } from "../src/modules/ask/infrastructure/schema.ts";

export const MAX_ROWS = 500;

export function parseDays(argv: readonly string[]): number {
  const at = argv.indexOf("--days");
  if (at === -1) return 7;
  const raw = argv[at + 1] ?? "";
  const days = Number(raw);
  if (!/^\d+$/.test(raw) || days < 1 || days > 90) {
    throw new Error("--days must be an integer between 1 and 90");
  }
  return days;
}

export function formatRow(row: { createdAt: Date; refused: boolean; question: string }): string {
  const when = `${row.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const status = row.refused ? "refused " : "answered";
  // One line per question, whatever the visitor typed.
  return `${when}  ${status}  ${row.question.replace(/\s+/g, " ")}`;
}

async function main(): Promise<void> {
  const days = parseDays(process.argv.slice(2));
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile(".env.local");
    } catch {
      // Reported below.
    }
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (.env.local or the terminal)");

  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    const db = drizzle(pool);
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await db
      .select({
        createdAt: askQuestions.createdAt,
        refused: askQuestions.refused,
        question: askQuestions.question,
      })
      .from(askQuestions)
      .where(gte(askQuestions.createdAt, since))
      .orderBy(desc(askQuestions.createdAt))
      .limit(MAX_ROWS);
    console.log(`${rows.length} question(s) in the last ${days} day(s)`);
    for (const row of rows) console.log(formatRow(row));
  } finally {
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
