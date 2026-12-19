import { execFileSync } from "node:child_process";
import { hoursBetween } from "../domain/build-hours";

/** Runs git with the given args and returns stdout, or `null` if the command fails. */
export type GitRunner = (args: string[]) => string | null;

/** Tag that freezes the figure at launch; until it exists the figure follows HEAD. */
export const LAUNCH_TAG = "launch";

const runGit: GitRunner = (args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};

function firstLine(output: string | null): number | null {
  const value = Number(output?.split("\n")[0]?.trim());
  return output !== null && Number.isInteger(value) && value > 0 ? value : null;
}

export type BuildHoursOptions = {
  /** Production builds must measure to the launch tag; anything else would be a false claim. */
  requireLaunchTag: boolean;
};

/** The deploy job sets `REQUIRE_LAUNCH_TAG=true`; previews and local builds do not. */
export function requiresLaunchTag(env: Record<string, string | undefined>): boolean {
  return env.REQUIRE_LAUNCH_TAG === "true";
}

/**
 * Hours between the first commit and the launch tag (or HEAD before launch). `null` when git
 * is missing or the clone is shallow: without the first commit any figure would be false.
 * With `requireLaunchTag` those cases, and a missing tag, fail the build instead.
 */
export function getBuildHours(
  git: GitRunner = runGit,
  options: BuildHoursOptions = { requireLaunchTag: requiresLaunchTag(process.env) },
): number | null {
  if (git(["rev-parse", "--is-shallow-repository"])?.trim() !== "false") {
    if (options.requireLaunchTag) {
      throw new Error(
        "Production build needs the full git history: check out with fetch-depth: 0 and tags.",
      );
    }
    return null;
  }

  const start = firstLine(git(["log", "--reverse", "--format=%ct"]));
  const tagged = firstLine(git(["log", "-1", "--format=%ct", `refs/tags/${LAUNCH_TAG}`]));
  if (tagged === null && options.requireLaunchTag) {
    throw new Error(
      `Production build needs the "${LAUNCH_TAG}" git tag (git tag ${LAUNCH_TAG} <sha> && git push origin ${LAUNCH_TAG}): without it the "built in" figure would keep growing.`,
    );
  }
  const end = tagged ?? firstLine(git(["log", "-1", "--format=%ct", "HEAD"]));

  return start === null || end === null ? null : hoursBetween(start, end);
}
