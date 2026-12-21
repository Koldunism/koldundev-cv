import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./client";

/** Integration tests only: the Docker database locally, a service container in CI. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://cv:cv@localhost:5433/koldundev_cv_test";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Tests truncate tables: anything but a database on this machine (Docker, CI service) is refused. */
export function assertLocalDatabase(url: string): void {
  const { hostname } = new URL(url);
  if (!LOCAL_HOSTS.has(hostname)) {
    throw new Error(`TEST_DATABASE_URL must point to a local database, not ${hostname}`);
  }
}

/**
 * Opens the test database and applies the migrations once. Test files run in parallel, so the
 * migration runs under an advisory lock.
 */
export async function openTestDb() {
  assertLocalDatabase(TEST_DATABASE_URL);
  const handle = createDb(TEST_DATABASE_URL);
  const client = await handle.pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(424242)");
    await migrate(handle.db, { migrationsFolder: "drizzle" });
  } finally {
    await client.query("SELECT pg_advisory_unlock(424242)");
    client.release();
  }
  return handle;
}
