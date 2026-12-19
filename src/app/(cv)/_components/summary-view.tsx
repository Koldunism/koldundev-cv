import type { CvView } from "@/modules/profile/application/cv-view";
import { ImpactStats } from "./impact-stats";
import { PrimaryCtas } from "./primary-ctas";

export function SummaryView({ view }: { view: CvView }) {
  return (
    <article className="flex flex-col gap-12 py-12 md:py-16">
      <header className="flex flex-col gap-4">
        <h1 className="font-serif text-display-name break-words">{view.name}</h1>
        <p className="font-serif text-role italic text-text-secondary">{view.role}</p>
        <p className="max-w-[62ch] font-serif text-lead">{view.summary}</p>
      </header>

      <ImpactStats stats={view.impactStats} />

      <section aria-labelledby="highlights-heading">
        <h2 id="highlights-heading" className="sr-only">
          Highlights
        </h2>
        <ol className="flex flex-col gap-4">
          {view.highlights.map((highlight) => (
            <li key={highlight.n} className="flex gap-3 font-serif text-body">
              <a
                href={highlight.href}
                aria-label={`Evidence for highlight ${highlight.n}`}
                className="min-w-6 shrink-0 font-mono text-caption text-accent-primary underline hover:text-accent-hover"
              >
                [{highlight.n}]
              </a>
              <span className="break-words">{highlight.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="stack-heading">
        <h2 id="stack-heading" className="sr-only">
          Stack
        </h2>
        <dl className="flex flex-col gap-3">
          {view.stack.map((group) => (
            <div key={group.id} className="flex flex-col gap-1 md:flex-row md:gap-6">
              <dt className="font-mono text-meta uppercase text-text-muted md:w-48 md:shrink-0">
                {group.group}
              </dt>
              <dd className="font-serif text-body">{group.items.join(" · ")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <PrimaryCtas view={view} />
    </article>
  );
}
