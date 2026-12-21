import {
  type AnchorView,
  parseViewParam,
  type ViewMode,
} from "@/modules/profile/application/cv-view";

/** Clicking the active option does nothing and must not emit an event (US-03 border 4). */
export function nextViewState(
  current: ViewMode,
  clicked: ViewMode,
): { mode: ViewMode; emit: boolean } {
  return { mode: clicked, emit: clicked !== current };
}

export type AnchorTarget = { id: string; view: AnchorView };

/**
 * The anchor a `#hash` points to and the view that shows it, only if the page really has it.
 * Never throws on bad escapes.
 */
export function anchorTarget(
  hash: string,
  anchors: ReadonlyMap<string, AnchorView>,
): AnchorTarget | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    const id = decodeURIComponent(raw);
    const view = anchors.get(id);
    return view === undefined ? null : { id, view };
  } catch {
    return null;
  }
}

/** The view to show for an anchor: its only view, or the current one if both views show it. */
export function modeForAnchor(current: ViewMode, view: AnchorView): ViewMode {
  return view === "both" ? current : view;
}

/** Canonical query: summary has none (`/`), deep has exactly one `view=deep`, first. */
export function canonicalSearch(search: string, mode: ViewMode): string {
  const params = new URLSearchParams(search);
  params.delete("view");
  const rest = params.toString();
  if (mode === "deep") return rest ? `?view=deep&${rest}` : "?view=deep";
  return rest ? `?${rest}` : "";
}

/**
 * What to show on load, from the URL only. A valid anchor opens the view that shows it (an anchor
 * both views show keeps the requested view); an unknown one is ignored and never switches it.
 */
export function resolveInitialView(
  search: string,
  hash: string,
  anchors: ReadonlyMap<string, AnchorView>,
): { mode: ViewMode; scrollTo: string | null; normalizeUrl: boolean } {
  const anchor = anchorTarget(hash, anchors);
  const requested = parseViewParam(new URLSearchParams(search).getAll("view"));
  const mode = anchor === null ? requested : modeForAnchor(requested, anchor.view);
  return {
    mode,
    scrollTo: anchor?.id ?? null,
    normalizeUrl: canonicalSearch(search, mode) !== search,
  };
}
