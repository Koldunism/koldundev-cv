import { lt, sql } from "drizzle-orm";
import type { Db } from "@/shared/db/client";
import { BudgetExhaustedError, RateLimitedError } from "@/shared/errors/domain-errors";
import type { ConsumeResult, Feature, RateLimiter } from "../application/rate-limiter";
import { endOfUtcDay, globalKey, LIMITS, retryAfterSec, windowStart } from "../domain/policy";
import { visitorKey } from "../domain/visitor-key";
import { rateLimitBuckets } from "./schema";

type Deps = {
  db: Db;
  secret: string;
  dailyCap: number;
  /** Runs work after the response (Next's `after`); the cleanup must never delay a visitor. */
  defer: (task: () => Promise<void>) => void;
};

/**
 * Postgres counters (ADR-002, ADR-005). Each step is one atomic upsert, so two concurrent
 * requests can never both read 9 and both pass. Order matters: a visitor over the limit is
 * rejected before touching the global budget, so abuse cannot drain it.
 */
export class DrizzleRateLimiter implements RateLimiter {
  constructor(private readonly deps: Deps) {}

  async consume({
    feature,
    ip,
    now,
  }: {
    feature: Feature;
    ip: string | null;
    now: Date;
  }): Promise<ConsumeResult> {
    const { max, windowSec } = LIMITS[feature];
    const windowEnd = new Date(windowStart(now, windowSec).getTime() + windowSec * 1000);

    const visitorCount = await this.increment(
      visitorKey(feature, ip, this.deps.secret, now),
      windowEnd,
    );
    if (visitorCount > max) {
      return { ok: false, error: new RateLimitedError(retryAfterSec(now, windowSec)) };
    }

    const globalCount = await this.increment(globalKey(now), endOfUtcDay(now));
    this.deps.defer(() => this.deleteExpired(now));
    if (globalCount > this.deps.dailyCap) {
      return { ok: false, error: new BudgetExhaustedError() };
    }
    return { ok: true };
  }

  private async increment(key: string, expiresAt: Date): Promise<number> {
    const [row] = await this.deps.db
      .insert(rateLimitBuckets)
      .values({ key, count: 1, expiresAt })
      .onConflictDoUpdate({
        target: rateLimitBuckets.key,
        set: { count: sql`${rateLimitBuckets.count} + 1` },
      })
      .returning({ count: rateLimitBuckets.count });
    if (!row) throw new Error("rate limit upsert returned no row");
    return row.count;
  }

  private async deleteExpired(now: Date): Promise<void> {
    try {
      await this.deps.db.delete(rateLimitBuckets).where(lt(rateLimitBuckets.expiresAt, now));
    } catch (error) {
      console.error("rate-limit: cleanup failed", error instanceof Error ? error.name : "unknown");
    }
  }
}
