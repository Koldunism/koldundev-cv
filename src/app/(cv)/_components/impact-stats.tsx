import Link from "next/link";
import { PAGE_ANCHORS } from "@/modules/profile/application/cv-sections";
import type { CvView } from "@/modules/profile/application/cv-view";

/**
 * Hairline and padding per cell. With 4 stats the grid is 2×2 on mobile and one row from
 * tablet up, so cell 2 opens a row on mobile only. Cells that open a row have no left padding
 * or divider, which keeps the text aligned with the rest of the page.
 */
function cellClass(index: number, count: number): string {
  if (index === 0) return "pl-0";
  if (count !== 4) return "border-l pl-4";
  return index === 2 ? "pl-0 md:border-l md:pl-4" : "border-l pl-4";
}

/** `#key-figures` is the anchor of Ask citations to the figures; only the summary shows it (#98). */
export function ImpactStats({ stats }: { stats: CvView["impactStats"] }) {
  const columns = stats.length === 4 ? "grid-cols-2 md:grid-cols-4" : "grid-cols-3";
  return (
    <section
      id={PAGE_ANCHORS.keyFigures}
      aria-labelledby="impact-heading"
      className="scroll-mt-8 motion-safe:transition-colors"
    >
      <h2 id="impact-heading" className="sr-only">
        Impact in numbers
      </h2>
      <ul className={`grid ${columns} gap-y-8 border-y border-border-default py-6`}>
        {stats.map((stat, index) => (
          <li
            key={stat.id}
            className={`flex flex-col gap-2 border-border-default pr-4 ${cellClass(index, stats.length)}`}
          >
            <span className="font-serif text-display-stat lining-nums tabular-nums">
              {stat.figure}
            </span>
            {stat.href ? (
              <Link
                href={stat.href}
                className="font-mono text-caption text-accent-primary underline hover:text-accent-hover"
              >
                {stat.caption}
                <span aria-hidden="true"> →</span>
              </Link>
            ) : (
              <span className="font-mono text-caption text-text-muted">{stat.caption}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
