/** Outlined button of the document style: one definition for every route (DESIGN.md §components). */
export const outlineButton =
  "inline-flex min-h-11 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary md:min-h-10";

/** Same, for an element that can be pressed (hover state). */
export const outlineButtonInteractive = `${outlineButton} hover:bg-bg-subtle`;

/** Filled button of the panels (Ask, Job Fit): the one primary action of a form. */
export const primaryButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm bg-text-primary px-4 font-mono text-ui text-on-ink disabled:cursor-not-allowed disabled:bg-border-strong";

/** Outlined button of the panels, on the surface colour. */
export const panelOutlineButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm border border-border-strong bg-bg-surface px-4 font-mono text-ui text-text-primary hover:bg-bg-subtle";
