import type { CvView } from "@/modules/profile/application/cv-view";

const STATUS_LABEL = {
  completed: null,
  "not-completed": "Not completed",
  "in-progress": "In progress",
} as const;

function SectionHeading({ n, id, title }: { n: number; id: string; title: string }) {
  return (
    <header className="flex flex-col gap-1">
      <p aria-hidden="true" className="font-mono text-meta uppercase text-accent-primary">
        §{n} — {title}
      </p>
      <h2 id={`${id}-heading`} className="font-serif text-h2">
        {title}
      </h2>
    </header>
  );
}

/**
 * Every section is anchored twice: `#s<n>` for the section and the item's own `SectionId` for
 * citations and deep links. Optional sections (e.g. no certifications) render nothing, heading
 * included, and the `§n` numbering closes the gap.
 */
export function DeepView({ view }: { view: CvView }) {
  const sections = [
    {
      key: "experience",
      title: "Experience",
      body: (
        <div className="flex flex-col gap-8">
          {view.experience.map((item) => (
            <article
              key={item.id}
              id={item.id}
              className="grid scroll-mt-8 motion-safe:transition-colors gap-2 border-t border-border-default pt-6 md:grid-cols-[11rem_1fr] md:gap-6"
            >
              <p className="font-mono text-meta text-text-muted">{item.period}</p>
              <div className="flex min-w-0 flex-col gap-3">
                <h3 className="font-serif text-h3 break-words">
                  {item.title} · {item.company}
                </h3>
                <p className="font-mono text-meta text-text-muted">{item.location}</p>
                {item.note ? (
                  <p className="font-serif text-body italic text-text-secondary break-words">
                    {item.note}
                  </p>
                ) : null}
                <ul className="flex list-disc flex-col gap-2 pl-5 font-serif text-body">
                  {item.bullets.map((bullet) => (
                    <li key={bullet} className="break-words">
                      {bullet}
                    </li>
                  ))}
                </ul>
                {item.tech.length > 0 ? (
                  <p className="font-mono text-caption text-text-muted break-words">
                    {item.tech.join(" · ")}
                  </p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ),
    },
    {
      key: "education",
      title: "Education",
      body: (
        <div className="flex flex-col gap-8">
          {view.education.map((item) => (
            <article
              key={item.id}
              id={item.id}
              className="grid scroll-mt-8 motion-safe:transition-colors gap-2 border-t border-border-default pt-6 md:grid-cols-[11rem_1fr] md:gap-6"
            >
              <p className="font-mono text-meta text-text-muted">{item.period}</p>
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="font-serif text-h3 break-words">{item.institution}</h3>
                <p className="font-serif text-body break-words">
                  {item.degree}
                  {STATUS_LABEL[item.status] ? ` · ${STATUS_LABEL[item.status]}` : ""}
                </p>
              </div>
            </article>
          ))}
        </div>
      ),
    },
    {
      key: "skills",
      title: "Skills",
      body: (
        <dl className="grid gap-x-12 gap-y-6 md:grid-cols-2">
          {view.stack.map((group) => (
            <div
              key={group.id}
              id={group.id}
              className="flex scroll-mt-8 motion-safe:transition-colors flex-col gap-1"
            >
              <dt className="font-mono text-meta uppercase text-text-muted">{group.group}</dt>
              <dd className="font-serif text-body">{group.items.join(" · ")}</dd>
            </div>
          ))}
        </dl>
      ),
    },
    {
      key: "languages",
      title: "Languages",
      body: (
        <ul className="flex flex-col gap-1 font-serif text-body">
          {view.languages.map((language) => (
            <li key={language.name}>
              {language.name} · {language.level}
            </li>
          ))}
        </ul>
      ),
    },
    ...(view.certifications.length > 0
      ? [
          {
            key: "certifications",
            title: "Certifications",
            body: (
              <ul className="flex flex-col gap-4 font-serif text-body">
                {view.certifications.map((item) => (
                  <li
                    key={item.id}
                    id={item.id}
                    className="scroll-mt-8 motion-safe:transition-colors"
                  >
                    {item.name} · {item.issuer} · {item.date}
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-12 xl:gap-16">
      {sections.map((section, index) => (
        <section
          key={section.key}
          id={`s${index + 1}`}
          aria-labelledby={`${section.key}-heading`}
          className="flex scroll-mt-8 motion-safe:transition-colors flex-col gap-6"
        >
          <SectionHeading n={index + 1} id={section.key} title={section.title} />
          {section.body}
        </section>
      ))}
    </div>
  );
}
