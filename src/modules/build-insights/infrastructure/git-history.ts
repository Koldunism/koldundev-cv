import { execFileSync } from "node:child_process";

/** Runs git with the given args and returns stdout, or `null` if the command fails. */
export type GitRunner = (args: string[]) => string | null;

/** Tag that freezes the build history at the end of E02; until it exists, HEAD is used. */
export const FREEZE_TAG = "v1";

const runGit: GitRunner = (args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};

export type ReadOptions = {
  /** Production builds must measure to the freeze tag; anything else would be a false claim. */
  requireFreezeTag: boolean;
};

/** The deploy job sets `REQUIRE_FREEZE_TAG=true`; previews and local builds do not. */
export function requiresFreezeTag(env: Record<string, string | undefined>): boolean {
  return env.REQUIRE_FREEZE_TAG === "true";
}

/**
 * Commit times (unix seconds) up to the freeze tag, or HEAD before it exists. `null` without git
 * or on a shallow clone: without the full history any figure would be false. With
 * `requireFreezeTag` those cases, and a missing tag, fail the build instead.
 */
export function readCommitTimes(
  git: GitRunner = runGit,
  options: ReadOptions = { requireFreezeTag: requiresFreezeTag(process.env) },
): number[] | null {
  if (git(["rev-parse", "--is-shallow-repository"])?.trim() !== "false") {
    if (options.requireFreezeTag) {
      throw new Error(
        "Production build needs the full git history: check out with fetch-depth: 0 and tags.",
      );
    }
    return null;
  }

  const tagged = git(["rev-parse", "--verify", "--quiet", `refs/tags/${FREEZE_TAG}`]) !== null;
  if (!tagged && options.requireFreezeTag) {
    throw new Error(
      `Production build needs the "${FREEZE_TAG}" git tag (git tag ${FREEZE_TAG} <sha> && git push origin ${FREEZE_TAG}): without it the "built in" figure would keep growing.`,
    );
  }

  const output = git(["log", "--format=%ct", tagged ? `refs/tags/${FREEZE_TAG}` : "HEAD"]);
  if (output === null) return null;
  const times = output
    .split("\n")
    .map((line) => Number(line.trim()))
    .filter((value) => Number.isInteger(value) && value > 0);
  return times.length > 0 ? times : null;
}

/** The oldest commit that added `path` (short sha and unix time), or `null` without history. */
export function firstAdded(git: GitRunner, path: string): { sha7: string; time: number } | null {
  const lines = git(["log", "--diff-filter=A", "--format=%h|%ct", "--", path])
    ?.split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const oldest = lines?.at(-1);
  if (!oldest) return null;
  const [sha, time] = oldest.split("|");
  const seconds = Number(time);
  return sha && Number.isInteger(seconds) ? { sha7: sha.slice(0, 7), time: seconds } : null;
}

export const defaultGit = runGit;
