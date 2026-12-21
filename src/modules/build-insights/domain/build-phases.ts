/** Artifact names of `build_artifact_opened` (ADR-006). */
export type BuildArtifact =
  | "idea_brief"
  | "market_research"
  | "prd"
  | "ux"
  | "system_design"
  | "adr"
  | "stories"
  | "tasks"
  | "release"
  | "ci_run"
  | "repo"
  | "suite";

export type PhaseDoc = {
  label: string;
  /** Repository-relative path; a trailing slash marks a folder. */
  path: string;
  artifact: BuildArtifact;
  /** Folders only: how to count their files ("7 ADRs"). README.md is not counted. */
  unit?: [singular: string, plural: string];
};

export type Phase = {
  n: string;
  name: string;
  skills: string[];
  docs: PhaseDoc[];
  /** Phase 06 has no document of its own: its evidence is the CI metrics of the page. */
  evidence?: "ci-metrics";
};

export const MAX_DOCS_PER_PHASE = 3;

/** The process of the suite (A-05), phase by phase, with the documents each one left. */
export const PHASES: readonly Phase[] = [
  {
    n: "01",
    name: "Discovery",
    skills: ["/idea-forge", "/market-scout"],
    docs: [
      { label: "idea-brief.md", path: "docs/01-discovery/idea-brief.md", artifact: "idea_brief" },
      {
        label: "market-research.md",
        path: "docs/01-discovery/market-research.md",
        artifact: "market_research",
      },
    ],
  },
  {
    n: "02",
    name: "Product",
    skills: ["/prd-architect"],
    docs: [{ label: "PRD.md", path: "docs/01-discovery/PRD.md", artifact: "prd" }],
  },
  {
    n: "03",
    name: "UX",
    skills: ["/ux-system"],
    docs: [
      { label: "user-flows.md", path: "docs/02-ux/user-flows.md", artifact: "ux" },
      { label: "DESIGN.md", path: "docs/02-ux/DESIGN.md", artifact: "ux" },
      {
        label: "visual-directions.html",
        path: "docs/02-ux/explorations/visual-directions.html",
        artifact: "ux",
      },
    ],
  },
  {
    n: "04",
    name: "Architecture",
    skills: ["/arch-blueprint", "/story-refiner"],
    docs: [
      {
        label: "system-design.md",
        path: "docs/03-architecture/system-design.md",
        artifact: "system_design",
      },
      {
        label: "adrs/",
        path: "docs/03-architecture/adrs/",
        artifact: "adr",
        unit: ["ADR", "ADRs"],
      },
      {
        label: "stories/",
        path: "docs/04-specs/stories/",
        artifact: "stories",
        unit: ["epic", "epics"],
      },
    ],
  },
  {
    n: "05",
    name: "Implementation",
    skills: ["/task-decomposer", "/db-modeler", "/api-builder", "/ui-builder"],
    docs: [
      {
        label: "tasks/",
        path: "docs/04-specs/tasks/",
        artifact: "tasks",
        unit: ["task file", "task files"],
      },
    ],
  },
  {
    n: "06",
    name: "Quality & Security",
    skills: ["/qa-verifier", "/code-auditor", "/sec-shield"],
    docs: [],
    evidence: "ci-metrics",
  },
  {
    n: "07",
    name: "Ops",
    skills: ["/ship-release", "/prod-triage"],
    docs: [
      {
        label: "publish-checklist.md",
        path: "docs/05-release/publish-checklist.md",
        artifact: "release",
      },
    ],
  },
];

/** Documents the page may link to (E02-US01 edge 2, plus `docs/05-release/` since 2026-12-21). */
const LINKABLE = [
  /^docs\/01-discovery\/[^/]+\.md$/,
  /^docs\/02-ux\/[^/]+\.md$/,
  /^docs\/02-ux\/explorations\/[^/]+\.html$/,
  /^docs\/03-architecture\/(?:[^/]+\/)*(?:[^/]+\.md)?$/,
  /^docs\/04-specs\/(?:[^/]+\/)*(?:[^/]+\.md)?$/,
  /^docs\/05-release\/[^/]+\.md$/,
];

/** Never linked, whatever the list says: private material and local settings. */
const NEVER = [/(^|\/)source\//, /(^|\/)\.env/, /^\.claude\/settings\.local\.json$/, /\.\./];

export function isLinkable(path: string): boolean {
  return !NEVER.some((rule) => rule.test(path)) && LINKABLE.some((rule) => rule.test(path));
}
