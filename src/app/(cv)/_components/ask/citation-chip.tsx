"use client";

import type { MouseEvent } from "react";
import type { Citation } from "../../_lib/ask-session";

type CitationChipProps = {
  citation: Citation;
  /** Runs before the browser follows the anchor (the mobile sheet minimizes itself). */
  onFollow?: () => void;
};

/**
 * `→ §1.1 UBIX`: a plain link to the cited anchor. ViewToggle listens to `hashchange`, opens the
 * view that shows the anchor and highlights it. Following the same chip twice does not change the
 * hash, so that case re-dispatches the event.
 */
export function CitationChip({ citation, onFollow }: CitationChipProps) {
  const href = `#${citation.sectionId}`;

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    onFollow?.();
    if (window.location.hash === href) {
      event.preventDefault();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      document.getElementById(citation.sectionId)?.scrollIntoView();
    }
  }

  return (
    <a
      href={href}
      onClick={follow}
      className="inline-flex min-h-7 items-center rounded-sm border border-accent-primary px-2 font-mono text-caption text-accent-primary hover:bg-bg-subtle"
    >
      <span aria-hidden="true">→&nbsp;</span>
      <span className="sr-only">Source: </span>
      {citation.label}
    </a>
  );
}
