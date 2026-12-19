import { parseViewParam, type ViewMode } from "@/modules/profile/application/cv-view";

/** Clicking the active option does nothing and must not emit an event (US-03 border 4). */
export function nextViewState(
  current: ViewMode,
  clicked: ViewMode,
): { mode: ViewMode; emit: boolean } {
  return { mode: clicked, emit: clicked !== current };
}

/** The id a `#hash` points to, only if the page really has it. Never throws on bad escapes. */
export function anchorTarget(hash: string, ids: ReadonlySet<string>): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    const id = decodeURIComponent(raw);
    return ids.has(id) ? id : null;
  } catch {
    return null;
  }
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
 * What to show on load, from the URL only. A valid anchor always means the deep view, because
 * every anchor target lives there; an unknown one is ignored and never switches the view.
 */
export function resolveInitialView(
  search: string,
  hash: string,
  ids: ReadonlySet<string>,
): { mode: ViewMode; scrollTo: string | null; normalizeUrl: boolean } {
  const anchor = anchorTarget(hash, ids);
  const requested = parseViewParam(new URLSearchParams(search).getAll("view"));
  const mode: ViewMode = anchor !== null ? "deep" : requested;
  return {
    mode,
    scrollTo: anchor,
    normalizeUrl: canonicalSearch(search, mode) !== search,
  };
}
