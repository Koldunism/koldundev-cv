import Link from "next/link";
import type { BuildInsightsView } from "@/modules/build-insights/application/build-insights-view";
import { REPO_URL, type TimelineRow } from "@/modules/build-insights/application/build-timeline";
import { PHASES } from "@/modules/build-insights/domain/build-phases";
import { outlineButtonInteractive } from "../../_shared/button-styles";
import { PrivacyLine } from "../../_shared/privacy-line";
import { ArtifactLink } from "./artifact-link";

const SUITE_URL = "https://github.com/Koldunism/ai-swe-suite";
/** Skills in the public suite: its README, "skills/: 19 skills de Claude Code en 7 fases". */
const SUITE_SKILLS = 19;
const docLink =
  "inline-block py-1 font-mono text-ui text-accent-primary underline break-words hover:text-accent-hover";
const metaText = "font-mono text-meta text-text-muted";

function metaLine(row: TimelineRow): string {
  if (row.evidence) return "Every pull request";
  if (row.notRun || !row.meta) return row.notRun ? "—" : "";
  const day = row.meta.day === null ? "" : `Day ${row.meta.day} · `;
  return `${day}${row.meta.date} · ${row.meta.sha7}`;
}

function Phase({ row }: { row: TimelineRow }) {
  const tone = row.notRun ? "text-text-muted" : "text-text-primary";
  return (
    <li className="grid grid-cols-[2rem_1fr] gap-x-4 gap-y-2 border-b border-border-default py-4 md:grid-cols-[3rem_13.75rem_1fr] md:gap-x-6 xl:grid-cols-[3rem_12.5rem_1fr_16rem]">
      <span
        aria-hidden="true"
        className={`font-serif text-h3 ${row.notRun ? "text-text-muted" : "text-accent-primary"}`}
      >
        {row.n}
      </span>
      <h3 className={`font-serif text-h3 ${tone}`}>{row.name}</h3>
      <ul className="col-span-2 font-mono text-caption text-text-muted md:col-span-1 md:col-start-2">
        {row.skills.map((skill) => (
          <li key={skill}>{skill}</li>
        ))}
      </ul>
      <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1 md:col-start-3 md:row-span-2 md:row-start-1 xl:contents">
        <ul className="flex min-w-0 flex-col xl:col-start-3 xl:row-span-2 xl:row-start-1">
          {row.evidence ? (
            <li>
              <a
                href="#ci-metrics"
                className="inline-block py-1 font-mono text-ui text-accent-primary hover:underline"
              >
                CI metrics of this deploy<span aria-hidden="true">{"\u00a0"}↓</span>
              </a>
            </li>
          ) : row.notRun ? (
            <li className="font-mono text-ui text-text-muted">Not run yet</li>
          ) : (
            row.docs.map((doc) => (
              <li key={doc.href}>
                <ArtifactLink href={doc.href} artifact={doc.artifact} className={docLink}>
                  {doc.label}
                </ArtifactLink>
              </li>
            ))
          )}
        </ul>
        <p className={`${metaText} xl:col-start-4 xl:row-start-1`}>{metaLine(row)}</p>
      </div>
    </li>
  );
}

function CiMetrics({ metrics }: { metrics: BuildInsightsView["metrics"] }) {
  return (
    <section
      id="ci-metrics"
      aria-labelledby="ci-metrics-heading"
      className="flex scroll-mt-8 flex-col gap-4"
    >
      <h2 id="ci-metrics-heading" className="font-serif text-h3">
        CI metrics of this deploy
      </h2>
      {metrics.status === "absent" ? (
        <p className="font-mono text-ui text-text-muted">Metrics appear after the first CI run.</p>
      ) : (
        <>
          {metrics.lastUpdated ? (
            <p className="font-mono text-ui text-status-warning">
              <span aria-hidden="true">⚠︎ </span>Last updated {metrics.lastUpdated}
            </p>
          ) : null}
          <dl className="border-t border-border-default">
            {metrics.rows.map((row) => (
              <div
                key={row.label}
                className="grid gap-1 border-b border-border-default py-3 md:grid-cols-[11.25rem_1fr] md:gap-6"
              >
                <dt className={metaText}>{row.label}</dt>
                <dd
                  className={`font-mono text-ui break-words ${
                    row.tone === "success"
                      ? "text-status-success"
                      : row.tone === "danger"
                        ? "text-status-danger"
                        : "text-text-primary"
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-baseline md:gap-2">
            <span className="font-mono text-meta text-text-muted">{metrics.generated}</span>
            <ArtifactLink href={metrics.ciRunUrl} artifact="ci_run" className={docLink}>
              View CI run
            </ArtifactLink>
          </p>
        </>
      )}
    </section>
  );
}

/** "How this was built" (E02), laid out as the Penpot design approved on 2026-12-21. */
export function BuildInsights({
  view,
  documentId,
}: {
  view: BuildInsightsView;
  documentId: string;
}) {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-5 pt-6 pb-16 md:gap-8 md:px-8 xl:px-16"
    >
      <div className="flex flex-col gap-1 border-b border-border-default pb-6 md:flex-row md:items-baseline md:gap-6">
        <p className="font-mono text-meta uppercase text-text-muted">
          DOC {documentId} · Appendix A
        </p>
        <Link
          href="/"
          className="inline-block py-1 font-mono text-ui text-accent-primary underline hover:text-accent-hover"
        >
          ← Back to the document
        </Link>
      </div>

      <header className="flex flex-col gap-1">
        <p aria-hidden="true" className="font-mono text-meta uppercase text-accent-primary">
          Appendix A — How this was built
        </p>
        <h1 className="font-serif text-h2">How this was built</h1>
      </header>

      <p className="max-w-[680px] font-serif text-body">
        Built with my own Claude Code skill suite,{" "}
        <ArtifactLink
          href={SUITE_URL}
          artifact="suite"
          className="underline hover:text-accent-primary"
        >
          ai-swe-suite
        </ArtifactLink>{" "}
        ({SUITE_SKILLS} skills, {PHASES.length} phases). Each phase left a document in this
        repository: open any of them on GitHub.
      </p>

      {view.total ? (
        <section aria-labelledby="days-heading" className="flex flex-col gap-2">
          <h2 id="days-heading" className="sr-only">
            Working days
          </h2>
          <ul className="grid md:grid-cols-3 md:gap-6">
            {[...view.days, { label: "Total", date: view.total.days, value: view.total.value }].map(
              (day) => (
                <li key={day.label} className="flex flex-col gap-1 py-3">
                  <span className="font-mono text-meta uppercase text-accent-primary">
                    {day.label}
                  </span>
                  <span className="font-mono text-caption text-text-muted">{day.date}</span>
                  <span className="font-mono text-ui">{day.value}</span>
                </li>
              ),
            )}
          </ul>
          <p className="font-mono text-caption text-text-muted">
            Measured from git: first to last commit of each day with commits. Days without commits
            are not counted.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="phases-heading" className="flex flex-col gap-4">
        <h2 id="phases-heading" className="font-serif text-h3">
          Seven phases, one document trail
        </h2>
        <ol className="border-t border-border-default">
          {view.timeline.map((row) => (
            <Phase key={row.n} row={row} />
          ))}
        </ol>
      </section>

      <CiMetrics metrics={view.metrics} />

      <div className="flex flex-col items-start gap-4 border-b border-border-default pb-8 md:flex-row md:items-center md:gap-6">
        <ArtifactLink href={REPO_URL} artifact="repo" mark="→" className={outlineButtonInteractive}>
          Browse the full repository
        </ArtifactLink>
        <ArtifactLink href={SUITE_URL} artifact="suite" className={docLink}>
          ai-swe-suite on GitHub
        </ArtifactLink>
      </div>

      <div>
        <Link href="/" className={outlineButtonInteractive}>
          ← Back to the document
        </Link>
      </div>

      <PrivacyLine />
    </main>
  );
}
