import { describe, expect, it } from "vitest";
import { cv } from "@/modules/profile/content/cv";
import { ASK_DIRECTLY_HINT, STANDARD_REFUSAL } from "./refusal-policy";
import { buildSystemPrompt, SYSTEM_PROMPT_VERSION } from "./system-prompt";

function stringsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(stringsOf);
  return [];
}

describe("buildSystemPrompt", () => {
  const prompt = buildSystemPrompt();

  it("contains the standard refusal verbatim, the A-07 hint and the third-person rule", () => {
    expect(prompt).toContain(STANDARD_REFUSAL);
    expect(prompt).toContain(ASK_DIRECTLY_HINT);
    expect(prompt).toContain("third person");
  });

  it("holds no CV facts: none of the content strings appears in it", () => {
    // Short tokens (e.g. "C1", "AWS") are too generic to signal duplication.
    const facts = stringsOf(cv).filter((text) => text.length >= 12);
    expect(facts.length).toBeGreaterThan(20);
    for (const fact of facts) expect(prompt).not.toContain(fact);
  });

  it("is pinned to its version: changing the text means bumping SYSTEM_PROMPT_VERSION and rerunning the evals", () => {
    expect({ version: SYSTEM_PROMPT_VERSION, prompt }).toMatchSnapshot();
  });
});
