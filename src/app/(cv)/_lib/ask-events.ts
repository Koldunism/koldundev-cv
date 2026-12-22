/** How the visitor reached Ask: the `entry_point` of `chat_started` (ADR-006). */
export type AskEntryPoint = "hero" | "floating" | "suggested_question" | "job_fit";

const OPEN_EVENT = "ask:open";

/**
 * The CTAs of the page and the Ask dock are separate client islands: a window event connects them
 * without a shared provider around the whole document.
 */
export function openAsk(entryPoint: AskEntryPoint): void {
  window.dispatchEvent(new CustomEvent<AskEntryPoint>(OPEN_EVENT, { detail: entryPoint }));
}

export function onOpenAsk(listener: (entryPoint: AskEntryPoint) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<AskEntryPoint>).detail);
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}

/** `07:42` for the rate-limit countdown; never negative. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
