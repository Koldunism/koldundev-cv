import { describe, expect, it } from "vitest";
import { affectsAnswers, shouldRunEvals } from "./should-run-evals";

describe("affectsAnswers", () => {
  it("is true for the prompt, the CV content, the contracts, the battery and dependencies", () => {
    for (const path of [
      "src/modules/ask/domain/system-prompt.ts",
      "src/modules/profile/content/cv.ts",
      "src/shared/contracts/ask.ts",
      "evals/ask-adversarial.jsonl",
      "scripts/evals/run-ask-evals.ts",
      "package.json",
      "pnpm-lock.yaml",
    ]) {
      expect(affectsAnswers([path]), path).toBe(true);
    }
  });

  it("is false for UI, docs, tests and workflows", () => {
    expect(
      affectsAnswers([
        "src/app/(cv)/_components/ask/ask-panel.tsx",
        "docs/HANDOFF.md",
        "tests/e2e/ask.spec.ts",
        ".github/workflows/ci.yml",
        "apps/package.json",
      ]),
    ).toBe(false);
  });
});

describe("shouldRunEvals", () => {
  const diffOf = (paths: string[]) => () => paths;

  it("runs when there is no previous commit (new branch or first push)", () => {
    expect(shouldRunEvals(undefined, "abc", diffOf([]))).toBe(true);
    // GitHub's "no previous commit" SHA (built, so the phone guard does not read it as a number).
    expect(shouldRunEvals("0".repeat(40), "abc", diffOf([]))).toBe(true);
  });

  it("runs when the diff cannot be read (e.g. force push)", () => {
    const broken = () => {
      throw new Error("bad object");
    };
    expect(shouldRunEvals("abc", "def", broken)).toBe(true);
  });

  it("skips when nothing that shapes an answer changed", () => {
    expect(shouldRunEvals("abc", "def", diffOf(["docs/HANDOFF.md"]))).toBe(false);
    expect(shouldRunEvals("abc", "def", diffOf(["src/modules/ask/domain/system-prompt.ts"]))).toBe(
      true,
    );
  });
});
