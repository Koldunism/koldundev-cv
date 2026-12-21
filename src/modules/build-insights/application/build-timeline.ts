import { type BuildArtifact, isLinkable, PHASES, type PhaseDoc } from "../domain/build-phases";
import { localDateOf, type WorkingDays } from "../domain/working-days";

export const REPO_URL = "https://github.com/Koldunism/koldundev-cv";
export const BUILD_TIME_ZONE = "Europe/Madrid";

/** What the timeline needs from the repository: files on disk and their git history. */
export type TimelinePorts = {
  exists: (path: string) => boolean;
  /** Files in a folder, README.md excluded. */
  countFiles: (dir: string) => number;
  firstAdded: (path: string) => { sha7: string; time: number } | null;
};

export type TimelineDoc = { label: string; href: string; artifact: BuildArtifact };

export type TimelineRow = {
  n: string;
  name: string;
  skills: string[];
  docs: TimelineDoc[];
  /** No document of the phase exists yet: shown muted as "Not run yet", never as a broken link. */
  notRun: boolean;
  /** `day` is null for a document added after the freeze tag; the whole meta is null without git. */
  meta: { day: number | null; date: string; sha7: string } | null;
  evidence?: "ci-metrics";
};

const isFolder = (doc: PhaseDoc) => doc.path.endsWith("/");

function toLink(doc: PhaseDoc, ports: TimelinePorts): TimelineDoc | null {
  if (!isLinkable(doc.path) || !ports.exists(doc.path)) return null;
  if (!isFolder(doc)) {
    return { label: doc.label, href: `${REPO_URL}/blob/main/${doc.path}`, artifact: doc.artifact };
  }
  const count = ports.countFiles(doc.path);
  if (count === 0) return null;
  const [singular, plural] = doc.unit ?? ["file", "files"];
  return {
    label: `${doc.label} · ${count} ${count === 1 ? singular : plural}`,
    href: `${REPO_URL}/tree/main/${doc.path.replace(/\/$/, "")}`,
    artifact: doc.artifact,
  };
}

/**
 * The 7 phases with the documents that exist, dated by the oldest of them. Paths come only
 * from the whitelisted catalog, so nothing outside `docs/` can be linked.
 */
export function buildTimeline(
  ports: TimelinePorts,
  /** `null` without the full git history: phases keep their links but get no date or sha. */
  history: WorkingDays | null,
  timeZone: string = BUILD_TIME_ZONE,
): TimelineRow[] {
  const localDate = localDateOf(timeZone);
  const dayOf = new Map(history?.days.map((day) => [day.date, day.n]));

  return PHASES.map((phase) => {
    const present = phase.docs.flatMap((doc) => {
      const link = toLink(doc, ports);
      return link ? [{ doc, link }] : [];
    });
    const base = { n: phase.n, name: phase.name, skills: phase.skills };
    if (phase.evidence) {
      return { ...base, docs: [], notRun: false, meta: null, evidence: phase.evidence };
    }

    // A shallow clone attributes every file to its one commit: never date from it.
    const added =
      history === null
        ? undefined
        : present
            .map(({ doc }) => ports.firstAdded(doc.path))
            .filter((entry) => entry !== null)
            .sort((a, b) => a.time - b.time)[0];
    const date = added ? localDate(added.time) : null;

    return {
      ...base,
      docs: present.map(({ link }) => link),
      notRun: present.length === 0,
      meta: added && date ? { day: dayOf.get(date) ?? null, date, sha7: added.sha7 } : null,
    };
  });
}
