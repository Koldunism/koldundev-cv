"use client";

import { useIsClient } from "./use-is-client";

const base =
  "inline-flex min-h-11 items-center rounded-sm px-4 font-mono text-ui disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10";

/**
 * Mounted only in the browser: without JavaScript they would do nothing. The panels they open
 * arrive with E03 (Ask) and E04 (Job Fit), so for now they are visible but disabled.
 */
export function InteractiveCtas() {
  if (!useIsClient()) return null;
  return (
    <>
      <button
        type="button"
        disabled
        title="Coming soon"
        className={`${base} bg-text-primary text-on-ink`}
      >
        Ask this document
      </button>
      <button
        type="button"
        disabled
        title="Coming soon"
        className={`${base} border border-border-strong text-text-primary`}
      >
        Check fit with your role
      </button>
    </>
  );
}
