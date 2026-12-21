import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

export type Db = NodePgDatabase;

let shared: { db: Db; pool: Pool } | null = null;

/**
 * Runtime database (Neon pooler in production, Docker locally), opened on first use so a page
 * that never touches the database never needs `DATABASE_URL`. One small pool per server
 * instance: the Neon pooler multiplexes the real connections.
 */
export function getDb(): Db {
  if (!shared) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    // A hung database must fail fast (502 from the route) instead of holding the function
    // until maxDuration. 5 s covers a Neon cold start. `query_timeout` is enforced by the
    // client: a `statement_timeout` startup parameter is not guaranteed through the pooler.
    const pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      query_timeout: 5_000,
    });
    shared = { db: drizzle(pool), pool };
  }
  return shared.db;
}

/** A separate client for integration tests and owner scripts; the caller closes the pool. */
export function createDb(url: string): { db: Db; pool: Pool } {
  const pool = new Pool({ connectionString: url, max: 5 });
  return { db: drizzle(pool), pool };
}
