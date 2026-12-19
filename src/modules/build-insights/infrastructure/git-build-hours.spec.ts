import { describe, expect, it } from "vitest";
import { type GitRunner, getBuildHours } from "./git-build-hours";

const H = 3600;

/** Fake git: maps the joined args to stdout, or null for a failing command. */
function fakeGit(answers: Record<string, string | null>): GitRunner {
  return (args) => (args.join(" ") in answers ? (answers[args.join(" ")] ?? null) : null);
}

const FIRST = "log --reverse --format=%ct";
const SHALLOW = "rev-parse --is-shallow-repository";
const TAG = "log -1 --format=%ct refs/tags/launch";
const HEAD = "log -1 --format=%ct HEAD";

describe("getBuildHours", () => {
  it("measures from the first commit to the launch tag when it exists", () => {
    const git = fakeGit({
      [SHALLOW]: "false\n",
      [FIRST]: `${10 * H}\n${20 * H}\n${99 * H}\n`,
      [TAG]: `${58 * H}\n`,
      [HEAD]: `${500 * H}\n`,
    });
    expect(getBuildHours(git)).toBe(48);
  });

  it("falls back to HEAD while there is no launch tag", () => {
    const git = fakeGit({
      [SHALLOW]: "false\n",
      [FIRST]: `${10 * H}\n${20 * H}\n`,
      [HEAD]: `${40 * H}\n`,
    });
    expect(getBuildHours(git)).toBe(30);
  });

  it("returns null on a shallow clone: the first commit is not there, any figure would be false", () => {
    const git = fakeGit({
      [SHALLOW]: "true\n",
      [FIRST]: `${10 * H}\n`,
      [HEAD]: `${40 * H}\n`,
    });
    expect(getBuildHours(git)).toBeNull();
  });

  it("returns null when git is unavailable", () => {
    expect(getBuildHours(fakeGit({}))).toBeNull();
  });

  it("returns null when git prints something that is not a timestamp", () => {
    const git = fakeGit({ [SHALLOW]: "false\n", [FIRST]: "garbage\n", [HEAD]: "also garbage\n" });
    expect(getBuildHours(git)).toBeNull();
  });
});
