"use client";

import type { ReactNode } from "react";
import type { BuildArtifact } from "@/modules/build-insights/domain/build-phases";
import { track } from "@/shared/analytics/track";

/**
 * External link to a build artifact on GitHub: opens in a new tab and reports which artifact
 * was opened (`build_artifact_opened`, ADR-006). The only client leaf of the page.
 */
export function ArtifactLink({
  href,
  artifact,
  className,
  mark = "↗",
  children,
}: {
  href: string;
  artifact: BuildArtifact;
  className: string;
  /** Trailing glyph: ↗ for inline links, → for the outlined button of the design. */
  mark?: "↗" | "→";
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => track("build_artifact_opened", { artifact })}
    >
      {children}
      <span aria-hidden="true">
        {"\u00a0"}
        {mark}
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
