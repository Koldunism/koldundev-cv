import type { CvView } from "@/modules/profile/application/cv-view";
import { ImpactStats } from "./impact-stats";
import { PrimaryCtas } from "./primary-ctas";

export function SummaryView({ view }: { view: CvView }) {
  return (
    <article className="flex flex-col gap-12 py-12 md:py-16 xl:gap-16">
      <header className="flex flex-col gap-4">
        <h1 className="font-serif text-display-name break-words">{view.name}</h1>
        <p className="font-serif text-role italic text-text-secondary">{view.role}</p>
        {/* Reading width is capped here, not on the whole column (DESIGN.md §2: lead max 62ch). */}
        <p className="max-w-[62ch] font-serif text-lead">{view.summary}</p>
      </header>

      <ImpactStats stats={view.impactStats} />

      <section aria-labelledby="highlights-heading">
        <h2 id="highlights-heading" className="sr-only">
          Highlights
        </h2>
        <ol className="grid gap-4 xl:grid-cols-3 xl:gap-12">
          {view.highlights.map((highlight) => (
            <li
              key={highlight.n}
              className="flex gap-3 font-serif text-body xl:flex-col xl:gap-2 xl:border-t xl:border-border-default xl:pt-4"
            >
              <a
                href={highlight.href}
                className="inline-flex min-h-6 min-w-6 shrink-0 items-center self-start font-mono text-caption text-accent-primary underline hover:text-accent-hover"
              >
                [{highlight.n}]
                <span className="sr-only"> evidence for highlight {highlight.n}</span>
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
        <dl className="grid gap-x-12 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
          {view.stack.map((group) => (
            <div key={group.id} className="flex flex-col gap-1">
              <dt className="font-mono text-meta uppercase text-text-muted">{group.group}</dt>
              <dd className="font-serif text-body">{group.items.join(" · ")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <PrimaryCtas view={view} />
    </article>
  );
}
