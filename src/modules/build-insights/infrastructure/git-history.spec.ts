import { describe, expect, it } from "vitest";
import { firstAdded, type GitRunner, readCommitTimes, requiresFreezeTag } from "./git-history";

/** Fake git: maps the joined args to stdout; anything else fails (null). */
function fakeGit(answers: Record<string, string>): GitRunner {
  return (args) => answers[args.join(" ")] ?? null;
}

const SHALLOW = "rev-parse --is-shallow-repository";
const TAG = "rev-parse --verify --quiet refs/tags/v1";
const LOG_TAG = "log --format=%ct refs/tags/v1";
const LOG_HEAD = "log --format=%ct HEAD";

describe("readCommitTimes", () => {
  it("reads the commits up to the v1 tag when it exists", () => {
    const git = fakeGit({
      [SHALLOW]: "false\n",
      [TAG]: "abc\n",
      [LOG_TAG]: "30\n20\n10\n",
      [LOG_HEAD]: "99\n30\n20\n10\n",
    });
    expect(readCommitTimes(git, { requireFreezeTag: false })).toEqual([30, 20, 10]);
  });

  it("reads up to HEAD while there is no v1 tag", () => {
    const git = fakeGit({ [SHALLOW]: "false\n", [LOG_HEAD]: "99\n10\n" });
    expect(readCommitTimes(git, { requireFreezeTag: false })).toEqual([99, 10]);
  });

  it("returns null on a shallow clone or without git: any figure would be false", () => {
    expect(
      readCommitTimes(fakeGit({ [SHALLOW]: "true\n" }), { requireFreezeTag: false }),
    ).toBeNull();
    expect(readCommitTimes(fakeGit({}), { requireFreezeTag: false })).toBeNull();
  });

  it("fails a production build on a shallow clone", () => {
    expect(() =>
      readCommitTimes(fakeGit({ [SHALLOW]: "true\n" }), { requireFreezeTag: true }),
    ).toThrow(/fetch-depth: 0/);
  });

  it("fails a production build without the v1 tag, with the command that creates it", () => {
    const git = fakeGit({ [SHALLOW]: "false\n", [LOG_HEAD]: "99\n10\n" });
    expect(() => readCommitTimes(git, { requireFreezeTag: true })).toThrow(/git tag v1/);
  });
});

describe("firstAdded", () => {
  it("returns the oldest commit that added the path", () => {
    const git = fakeGit({
      "log --diff-filter=A --format=%h|%ct -- docs/PRD.md": "bbbbbbb|200\naaaaaaa|100\n",
    });
    expect(firstAdded(git, "docs/PRD.md")).toEqual({ sha7: "aaaaaaa", time: 100 });
  });

  it("returns null for a path without history", () => {
    expect(firstAdded(fakeGit({}), "docs/nothing.md")).toBeNull();
    expect(
      firstAdded(
        fakeGit({ "log --diff-filter=A --format=%h|%ct -- docs/x.md": "\n" }),
        "docs/x.md",
      ),
    ).toBeNull();
  });
});

describe("requiresFreezeTag", () => {
  it("is on only when the deploy job sets REQUIRE_FREEZE_TAG=true", () => {
    expect(requiresFreezeTag({ REQUIRE_FREEZE_TAG: "true" })).toBe(true);
    expect(requiresFreezeTag({})).toBe(false);
    expect(requiresFreezeTag({ REQUIRE_LAUNCH_TAG: "true" })).toBe(false);
  });
});
