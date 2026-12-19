import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { capture, initAnalytics, resetAnalyticsForTests } from "./client";
import { POSTHOG_OPTIONS } from "./config";
import { track } from "./track";

const init = vi.fn();
const captureSpy = vi.fn();
vi.mock("posthog-js", () => ({ default: { init, capture: captureSpy } }));

const CONFIG = { key: "phc_test_key_0000000000", host: "https://eu.i.posthog.com" } as const;

beforeEach(() => {
  init.mockReset();
  captureSpy.mockReset();
  resetAnalyticsForTests();
});

describe("initAnalytics", () => {
  it("does nothing without configuration: PostHog is not even loaded", async () => {
    await initAnalytics(null);
    track("view_mode_switched", { to_mode: "deep" });
    expect(init).not.toHaveBeenCalled();
    expect(captureSpy).not.toHaveBeenCalled();
  });

  it("lets bots in only when explicitly asked (E2E)", async () => {
    await initAnalytics(CONFIG, { allowBots: true });
    expect(init).toHaveBeenCalledWith(
      CONFIG.key,
      expect.objectContaining({ opt_out_useragent_filter: true }),
    );
  });

  it("initializes once with the cookieless options and the EU host", async () => {
    await initAnalytics(CONFIG);
    await initAnalytics(CONFIG);
    expect(init).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledWith(CONFIG.key, { ...POSTHOG_OPTIONS, api_host: CONFIG.host });
  });
});

describe("track", () => {
  it("sends the event name and exactly the declared props", async () => {
    await initAnalytics(CONFIG);
    track("chat_answer_received", {
      latency_ms: 812,
      citations_count: 2,
      refused: false,
      turn_index: 1,
    });
    expect(captureSpy).toHaveBeenCalledExactlyOnceWith("chat_answer_received", {
      latency_ms: 812,
      citations_count: 2,
      refused: false,
      turn_index: 1,
    });
  });

  it("never throws if PostHog fails (ad blocker, network): the event is lost in silence", async () => {
    await initAnalytics(CONFIG);
    captureSpy.mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => capture("contact_clicked", { channel: "email" })).not.toThrow();
  });

  it("survives PostHog failing to load", async () => {
    init.mockImplementation(() => {
      throw new Error("blocked");
    });
    await expect(initAnalytics(CONFIG)).resolves.toBeUndefined();
    expect(() => track("contact_clicked", { channel: "linkedin" })).not.toThrow();
    expect(captureSpy).not.toHaveBeenCalled();
  });
});

describe("source guard", () => {
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) && !/\.spec\./.test(name) ? [path] : [];
    });

  it("no source calls identify(), alias() or group() (visitors stay anonymous)", () => {
    const offenders = sources("src").filter((file) =>
      /\.(identify|alias|group|setPersonProperties)\s*\(/.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("only the analytics module imports posthog-js", () => {
    const offenders = sources("src").filter(
      (file) =>
        /from\s+["']posthog-js|import\(\s*["']posthog-js/.test(readFileSync(file, "utf8")) &&
        !file.replaceAll("\\", "/").endsWith("src/shared/analytics/client.ts"),
    );
    expect(offenders).toEqual([]);
  });
});
