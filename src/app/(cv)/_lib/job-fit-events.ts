const OPEN_EVENT = "job-fit:open";

/** The CTAs of the page and the Job Fit drawer are separate client islands, like Ask's. */
export function openJobFit(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenJobFit(listener: () => void): () => void {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
