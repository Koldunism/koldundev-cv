import { existsSync, readdirSync } from "node:fs";
import { toBuildInsightsView } from "../application/build-insights-view";
import { BUILD_TIME_ZONE, buildTimeline, type TimelinePorts } from "../application/build-timeline";
import { type WorkingDays, workingDays } from "../domain/working-days";
import { defaultGit, firstAdded, readCommitTimes } from "./git-history";
import { readBuildMetrics } from "./read-build-metrics";

/** The repository as the timeline sees it: files on disk (cwd = repo root) and their history. */
const repoPorts: TimelinePorts = {
  exists: (path) => existsSync(path),
  countFiles: (dir) =>
    existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true }).filter(
          (entry) => entry.isFile() && entry.name !== "README.md",
        ).length
      : 0,
  firstAdded: (path) => firstAdded(defaultGit, path),
};

/** Working days up to the freeze tag; `null` without the full history (never a false figure). */
export function loadBuildHistory(): WorkingDays | null {
  const times = readCommitTimes();
  return times ? workingDays(times, BUILD_TIME_ZONE) : null;
}

/** Composition root of "How this was built", run once at build time. */
export function loadBuildInsights() {
  const history = loadBuildHistory();
  const empty: WorkingDays = { days: [], totalHours: 0, totalCommits: 0 };
  return toBuildInsightsView({
    history,
    timeline: buildTimeline(repoPorts, history ?? empty),
    metrics: readBuildMetrics(),
  });
}
