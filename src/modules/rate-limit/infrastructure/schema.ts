import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Fixed-window counters (ADR-005). `key` is `ask:<hmac>:<windowStart>` for a visitor or
 * `global:<YYYY-MM-DD>` for the daily LLM budget. There is no IP column: the visitor is only
 * ever an HMAC with a daily salt.
 */
export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limit_buckets_expires_at_idx").on(table.expiresAt)],
);
