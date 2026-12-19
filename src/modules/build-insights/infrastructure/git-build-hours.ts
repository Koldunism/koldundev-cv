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

/**
 * Hours between the first commit and the launch tag (or HEAD before launch). `null` when git
 * is missing or the clone is shallow: without the first commit any figure would be false.
 */
export function getBuildHours(git: GitRunner = runGit): number | null {
  if (git(["rev-parse", "--is-shallow-repository"])?.trim() !== "false") return null;

  const start = firstLine(git(["log", "--reverse", "--format=%ct"]));
  const end =
    firstLine(git(["log", "-1", "--format=%ct", `refs/tags/${LAUNCH_TAG}`])) ??
    firstLine(git(["log", "-1", "--format=%ct", "HEAD"]));

  return start === null || end === null ? null : hoursBetween(start, end);
}
