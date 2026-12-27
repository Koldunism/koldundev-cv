import { existsSync, readFileSync } from "node:fs";
import { BuildMetricsSchema, type BuildMetricsState } from "../domain/build-metrics.schema";

/** The deploy job downloads the artifact of the run to the repository root. */
const readDefault = () =>
  existsSync("build-metrics.json") ? readFileSync("build-metrics.json", "utf8") : null;

/**
 * Reads `build-metrics.json`. A missing or invalid file never fails the build: the page shows
 * the empty state, and an invalid file leaves a warning in the build log (E02-US02 scenario 3).
 */
export function readBuildMetrics(
  read: () => string | null = readDefault,
  warn: (message: string) => void = console.warn,
): BuildMetricsState {
  const text = read();
  if (text === null) return { status: "absent" };

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    warn("build-metrics.json invalid: not JSON");
    return { status: "absent" };
  }

  const parsed = BuildMetricsSchema.safeParse(json);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".") || "root";
    warn(`build-metrics.json invalid: ${field}`);
    return { status: "absent" };
  }

  return { status: "ok", metrics: parsed.data };
}
