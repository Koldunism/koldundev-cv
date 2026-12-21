import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/shared/db/client";
import { openTestDb } from "@/shared/db/test-db";
import { DrizzleRateLimiter } from "./drizzle-rate-limiter";
import { rateLimitBuckets } from "./schema";

/**
 * Integration tests against a real PostgreSQL: the Docker one locally
 * (`docker compose -f infra/docker-compose.dev.yml up -d`) and a service container in CI. They use
 * their own database because every test truncates the table.
 */
let db: Db;
let closePool: () => Promise<void>;
const IP = "203.0.113.7";
const NOW = new Date("2026-12-21T10:07:30Z");

let deferred: Promise<void>[] = [];
function limiter(dailyCap = 300) {
  return new DrizzleRateLimiter({
    db,
    secret: "i".repeat(40), // synthetic: never a value the secret scanner reads as a key
    dailyCap,
    defer: (task) => {
      deferred.push(task());
    },
  });
}

beforeAll(async () => {
  const handle = await openTestDb();
  db = handle.db;
  closePool = () => handle.pool.end();
});

beforeEach(async () => {
  deferred = [];
  await db.execute(sql`TRUNCATE ${rateLimitBuckets}`);
});

afterAll(async () => {
  await closePool();
});

describe("DrizzleRateLimiter", () => {
  it("allows 10 questions in a window and rejects the 11th with the seconds left", async () => {
    const rl = limiter();
    for (let i = 0; i < 10; i += 1) {
      expect(await rl.consume({ feature: "ask", ip: IP, now: NOW })).toEqual({ ok: true });
    }
    const eleventh = await rl.consume({ feature: "ask", ip: IP, now: NOW });
    expect(eleventh.ok).toBe(false);
    if (eleventh.ok) return;
    expect(eleventh.error.code).toBe("RATE_LIMITED");
    expect(eleventh.error).toMatchObject({ retryAfterSec: 150 });
  });

  it("lets exactly one of two concurrent requests through at count 9", async () => {
    const rl = limiter();
    for (let i = 0; i < 9; i += 1) await rl.consume({ feature: "ask", ip: IP, now: NOW });
    const results = await Promise.all([
      rl.consume({ feature: "ask", ip: IP, now: NOW }),
      rl.consume({ feature: "ask", ip: IP, now: NOW }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toHaveLength(1);
  });

  it("does not spend the global budget on a visitor over the limit", async () => {
    const rl = limiter();
    for (let i = 0; i < 12; i += 1) await rl.consume({ feature: "ask", ip: IP, now: NOW });
    const [global] = await db
      .select({ count: rateLimitBuckets.count })
      .from(rateLimitBuckets)
      .where(sql`${rateLimitBuckets.key} = 'global:2026-12-21'`);
    expect(global?.count).toBe(10);
  });

  it("rejects every visitor once the daily budget is spent", async () => {
    const rl = limiter(2);
    expect((await rl.consume({ feature: "ask", ip: "192.0.2.1", now: NOW })).ok).toBe(true);
    expect((await rl.consume({ feature: "ask", ip: "192.0.2.2", now: NOW })).ok).toBe(true);
    const third = await rl.consume({ feature: "ask", ip: "192.0.2.3", now: NOW });
    expect(third.ok).toBe(false);
    if (!third.ok) expect(third.error.code).toBe("BUDGET_EXHAUSTED");
  });

  it("deletes expired buckets after an insert", async () => {
    await db.insert(rateLimitBuckets).values({
      key: "ask:old:0",
      count: 4,
      expiresAt: new Date("2026-12-20T00:00:00Z"),
    });
    await limiter().consume({ feature: "ask", ip: IP, now: NOW });
    await Promise.all(deferred);
    const keys = (await db.select({ key: rateLimitBuckets.key }).from(rateLimitBuckets)).map(
      (row) => row.key,
    );
    expect(keys).not.toContain("ask:old:0");
    expect(keys).toHaveLength(2);
  });

  it("never stores the IP in clear text", async () => {
    await limiter().consume({ feature: "ask", ip: IP, now: NOW });
    const rows = await db.select().from(rateLimitBuckets);
    expect(JSON.stringify(rows)).not.toContain(IP);
  });
});
