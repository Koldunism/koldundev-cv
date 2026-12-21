"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CvView, ViewMode } from "@/modules/profile/application/cv-view";
import { track } from "@/shared/analytics/track";
import { useIsClient } from "../../_shared/use-is-client";
import {
  anchorTarget,
  canonicalSearch,
  modeForAnchor,
  nextViewState,
  resolveInitialView,
} from "../_lib/view-state";

// Approved in Penpot (E03 · citation; #98 boards): subtle background plus a 2 px accent outline,
// for 2 s. The background spreads 8 px around the block (a shadow, so nothing moves: CLS 0) and
// the outline sits on its edge, so the text never touches the border.
const HIGHLIGHT_CLASSES = [
  "bg-bg-subtle",
  "shadow-[0_0_0_8px_var(--color-bg-subtle)]",
  "outline-2",
  "outline-offset-8",
  "outline-accent-primary",
];
const HIGHLIGHT_MS = 2000;

const OPTIONS: { mode: ViewMode; label: string }[] = [
  { mode: "summary", label: "30-second view" },
  { mode: "deep", label: "Deep dive" },
];

const segment =
  "inline-flex min-h-11 items-center border border-border-strong px-4 font-mono text-ui md:min-h-10";

type ViewToggleProps = {
  summary: ReactNode;
  deep: ReactNode;
  /** Public anchors of the page and their view: the only thing a `#hash` is validated against. */
  anchors: CvView["anchors"];
};

/**
 * Owns the view mode. The server always renders `summary`; the URL is read only inside effects,
 * so hydration never mismatches. The mode is mirrored into `?view=` with `replaceState`, so the
 * toggle never adds history entries.
 */
export function ViewToggle({ summary, deep, anchors }: ViewToggleProps) {
  const isClient = useIsClient();
  const ids = useMemo(() => new Map(anchors.map((anchor) => [anchor.id, anchor.view])), [anchors]);
  const [mode, setMode] = useState<ViewMode>("summary");
  const [target, setTarget] = useState<{ id: string; seq: number } | null>(null);
  // Rapid clicks may arrive before React re-renders: decide from the ref, not from stale state.
  const modeRef = useRef<ViewMode>("summary");

  const applyMode = useCallback((next: ViewMode) => {
    modeRef.current = next;
    setMode(next);
  }, []);

  // Initial state from the URL (deep links, `?view=foo` normalization, anchors).
  useEffect(() => {
    const initial = resolveInitialView(window.location.search, window.location.hash, ids);
    applyMode(initial.mode);
    if (initial.normalizeUrl) {
      const { pathname, search, hash } = window.location;
      window.history.replaceState(
        null,
        "",
        `${pathname}${canonicalSearch(search, initial.mode)}${hash}`,
      );
    }
    if (initial.scrollTo) setTarget({ id: initial.scrollTo, seq: 1 });
  }, [ids, applyMode]);

  // A `[n]` reference or an Ask chip may point at an anchor the current view hides (a deep-view
  // section, or the summary's key figures): following it opens that view and goes to the anchor.
  // The header and DocMeta are in both views, so the view stays.
  useEffect(() => {
    function onHashChange() {
      const anchor = anchorTarget(window.location.hash, ids);
      if (anchor === null) return;
      const next = modeForAnchor(modeRef.current, anchor.view);
      const { emit } = nextViewState(modeRef.current, next);
      applyMode(next);
      const { pathname, search, hash } = window.location;
      window.history.replaceState(null, "", `${pathname}${canonicalSearch(search, next)}${hash}`);
      if (emit) track("view_mode_switched", { to_mode: next });
      setTarget((previous) => ({ id: anchor.id, seq: (previous?.seq ?? 0) + 1 }));
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [ids, applyMode]);

  // Back/forward: the entry we land on carries its own URL, so the mode follows it. Not a user
  // action on the toggle, so no telemetry event; the browser restores the scroll position.
  useEffect(() => {
    function onPopState() {
      const state = resolveInitialView(window.location.search, window.location.hash, ids);
      applyMode(state.mode);
      setTarget(null);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [ids, applyMode]);

  // Once the view that shows the anchor is visible: scroll to it and highlight it for 2 s.
  useEffect(() => {
    if (target === null) return;
    const view = ids.get(target.id);
    if (view === undefined || modeForAnchor(mode, view) !== mode) return;
    const element = document.getElementById(target.id);
    if (!element) return;
    element.scrollIntoView();
    element.classList.add(...HIGHLIGHT_CLASSES);
    const timer = window.setTimeout(
      () => element.classList.remove(...HIGHLIGHT_CLASSES),
      HIGHLIGHT_MS,
    );
    return () => {
      window.clearTimeout(timer);
      element.classList.remove(...HIGHLIGHT_CLASSES);
    };
  }, [target, mode, ids]);

  function select(clicked: ViewMode) {
    const { mode: next, emit } = nextViewState(modeRef.current, clicked);
    if (!emit) return;
    applyMode(next);
    setTarget(null);
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", `${pathname}${canonicalSearch(search, next)}`);
    track("view_mode_switched", { to_mode: next });
  }

  return (
    <>
      {isClient ? (
        <fieldset aria-label="Choose view" data-print="hide" className="flex w-fit min-w-0">
          {OPTIONS.map((option, index) => {
            const pressed = mode === option.mode;
            return (
              <button
                key={option.mode}
                type="button"
                aria-pressed={pressed}
                onClick={() => select(option.mode)}
                className={`${segment} ${index === 0 ? "rounded-l-sm" : "-ml-px rounded-r-sm"} ${
                  pressed
                    ? "bg-text-primary text-on-ink"
                    : "bg-bg-surface text-text-primary hover:bg-bg-subtle"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </fieldset>
      ) : (
        // Same box before hydration, so nothing moves when the real buttons appear (CLS).
        // Removed by CSS when scripting is off (see globals.css).
        <div aria-hidden="true" data-print="hide" className="js-placeholder invisible flex w-fit">
          {OPTIONS.map((option, index) => (
            <span
              key={option.mode}
              className={`${segment} ${index === 0 ? "rounded-l-sm" : "-ml-px rounded-r-sm"}`}
            >
              {option.label}
            </span>
          ))}
        </div>
      )}
      <div data-view-panel="summary" data-inactive={mode === "summary" ? undefined : ""}>
        {summary}
      </div>
      <div data-view-panel="deep" data-inactive={mode === "deep" ? undefined : ""}>
        {deep}
      </div>
    </>
  );
}
