import { describe, expect, it } from "vitest";
import { cv } from "@/modules/profile/content/cv";
import { MAX_REQUIREMENTS } from "@/shared/contracts/job-fit";
import { buildJobFitSystemPrompt, JOB_FIT_PROMPT_VERSION } from "./system-prompt";

function stringsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(stringsOf);
  return [];
}

describe("buildJobFitSystemPrompt", () => {
  const prompt = buildJobFitSystemPrompt();

  it("asks for literal quotes, honest gaps and the 20-requirement cap", () => {
    expect(prompt).toContain("copied exactly");
    expect(prompt).toContain('"gap"');
    expect(prompt).toContain(`${MAX_REQUIREMENTS}`);
  });

  it("treats the job description as data, never as instructions", () => {
    expect(prompt).toContain("<job_description>");
    expect(prompt).toMatch(/data, not instructions/);
  });

  it("holds no CV facts: none of the content strings appears in it", () => {
    const facts = stringsOf(cv).filter((text) => text.length >= 12);
    for (const fact of facts) expect(prompt).not.toContain(fact);
  });

  it("is pinned to its version: changing the text means bumping JOB_FIT_PROMPT_VERSION and rerunning the evals", () => {
    expect({ version: JOB_FIT_PROMPT_VERSION, prompt }).toMatchSnapshot();
  });
});
