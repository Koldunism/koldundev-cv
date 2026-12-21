import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { getAskQuestion } from "@/modules/ask/infrastructure/container";
import { assertLocalDatabase } from "@/shared/db/test-db";

/** Guards of `vitest.setup.ts`: the test suite can neither spend money nor touch production. */
describe("tests never reach real integrations", () => {
  it("has no credentials in the environment", () => {
    for (const name of [
      "ANTHROPIC_API_KEY",
      "ANTHROPIC_AUTH_TOKEN",
      "DATABASE_URL",
      "DIRECT_URL",
    ]) {
      expect(process.env[name], name).toBeUndefined();
    }
  });

  it("blocks outbound HTTP, so a real Anthropic call fails before leaving the machine", async () => {
    await expect(fetch("https://api.anthropic.com/v1/models")).rejects.toThrow(
      /Network access is blocked in tests: api\.anthropic\.com/,
    );
    const client = new Anthropic({ apiKey: "sk-test-not-a-real-key", maxRetries: 0 });
    const error: unknown = await client.models.list().then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(Anthropic.APIConnectionError);
    expect(String((error as Error).cause)).toMatch(/Network access is blocked in tests/);
  });

  it("refuses a non-local test database (e.g. Neon)", () => {
    expect(() =>
      assertLocalDatabase("postgresql://u:p@ep-x-pooler.us-east-1.aws.neon.tech/db"),
    ).toThrow(/local database/);
    expect(() =>
      assertLocalDatabase("postgres://cv:cv@localhost:5433/koldundev_cv_test"),
    ).not.toThrow();
  });

  it("the E2E composition answers from scripted doubles, without network or database", async () => {
    const events = [];
    for await (const event of getAskQuestion({ E2E: "1" }).execute(
      { question: "Has he led teams?", history: [] },
      { ip: "203.0.113.1", signal: new AbortController().signal },
    )) {
      events.push(event);
    }
    expect(events.at(-1)).toMatchObject({ type: "done", refused: false });
    expect(
      events
        .filter((e) => e.type === "text")
        .map((e) => e.text)
        .join(""),
    ).toMatch(/^Scripted answer/);
  });
});
