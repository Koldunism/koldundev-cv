"use client";

import {
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { track } from "@/shared/analytics/track";
import { useIsClient } from "../../../_shared/use-is-client";
import { type AskEntryPoint, formatCountdown, onOpenAsk } from "../../_lib/ask-events";
import {
  askSessionReducer,
  historyOf,
  INITIAL_SESSION,
  validateQuestion,
} from "../../_lib/ask-session";
import { askStream } from "../../_lib/ask-stream-client";
import { AskConversation } from "./ask-conversation";

const SLOW_AFTER_MS = 8000;
const WIDE_QUERY = "(width >= 80rem)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Desktop (≥ 1280 px) shows the aside; below it, the bar and the bottom sheet. */
function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

const barClass =
  "fixed inset-x-0 bottom-0 z-20 flex min-h-18 items-center gap-4 border-t border-text-primary bg-bg-surface px-5 py-3 md:px-8";

/**
 * "Ask this document" (E03-US01, US-03): owns the conversation and places it in the layout the
 * approved Penpot design gives each width. The conversation lives in memory only; the server sees
 * at most the last 10 turns.
 */
export function AskDock() {
  const isClient = useIsClient();
  const wide = useWide();
  const titleId = useId();
  const [session, dispatch] = useReducer(askSessionReducer, INITIAL_SESSION);
  const [draft, setDraft] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  // Typing straight into the always-visible aside counts as the floating panel, not the hero CTA.
  const entryRef = useRef<AskEntryPoint>("floating");
  const startedRef = useRef(false);
  // Handlers run after a commit: they read the session through a ref, not a stale closure.
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const ask = useCallback(async (input: string, entryPoint?: AskEntryPoint) => {
    const status = sessionRef.current.status.kind;
    // One request at a time (double click, Enter + click); nothing while limited.
    if (controllerRef.current || status === "rate-limited" || status === "budget") return;
    const valid = validateQuestion(input);
    if (!valid.ok) {
      setValidationError(valid.message);
      return;
    }
    const { question } = valid;
    if (!startedRef.current) {
      startedRef.current = true;
      track("chat_started", { entry_point: entryPoint ?? entryRef.current });
    }

    const history = historyOf(sessionRef.current.exchanges);
    const turnIndex = sessionRef.current.exchanges.length;
    const controller = new AbortController();
    controllerRef.current = controller;
    setValidationError(null);
    setAnnouncement("");
    setDraft("");
    dispatch({ type: "submitted", question });
    const slowTimer = window.setTimeout(() => dispatch({ type: "slow" }), SLOW_AFTER_MS);

    let answer = "";
    let citations = 0;
    try {
      for await (const event of askStream({ question, history }, { signal: controller.signal })) {
        dispatch({ type: "event", event, at: Date.now() });
        if (event.type === "text") answer += event.text;
        if (event.type === "citation") citations += 1;
        if (event.type === "done") {
          setAnnouncement(answer);
          track("chat_answer_received", {
            latency_ms: event.latencyMs,
            citations_count: citations,
            refused: event.refused,
            turn_index: turnIndex,
          });
        }
        if (event.type === "error") {
          if (event.code === "RATE_LIMITED" || event.code === "BUDGET_EXHAUSTED") {
            track("chat_rate_limited", { feature: "chat" });
          } else {
            setDraft(question);
          }
        }
      }
    } catch {
      // Stop (or the page going away): the question goes back to the input, nothing is filed.
      dispatch({ type: "stopped" });
      setDraft(question);
    } finally {
      window.clearTimeout(slowTimer);
      controllerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => controllerRef.current?.abort(), []);
  useEffect(() => stop, [stop]);

  // Rate-limit countdown; when it ends the blocked question comes back to the input.
  const { status } = session;
  useEffect(() => {
    if (status.kind !== "rate-limited") return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= status.until) {
        dispatch({ type: "limitExpired" });
        setDraft(status.question);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  // CTAs of the page: on desktop they focus the aside, below it they open the sheet.
  useEffect(
    () =>
      onOpenAsk((entryPoint) => {
        entryRef.current = entryPoint;
        if (window.matchMedia(WIDE_QUERY).matches) inputRef.current?.focus();
        else setSheetOpen(true);
      }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || wide) return;
    if (sheetOpen && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!sheetOpen && dialog.open) {
      dialog.close();
    }
  }, [sheetOpen, wide]);

  // The button that opened the sheet may be gone once a question is asked ("Ask this document"
  // becomes "Expand"), so the browser cannot return focus to it: the bar's button takes it.
  // Following a citation is the exception: the reader is going to the cited section.
  const barButtonRef = useRef<HTMLButtonElement>(null);
  const focusBarOnCloseRef = useRef(true);

  const minimize = useCallback((focusBar = true) => {
    focusBarOnCloseRef.current = focusBar;
    dialogRef.current?.close();
    setSheetOpen(false);
  }, []);

  const onSheetClose = useCallback(() => {
    setSheetOpen(false);
    if (focusBarOnCloseRef.current) requestAnimationFrame(() => barButtonRef.current?.focus());
    focusBarOnCloseRef.current = true;
  }, []);

  const conversation = (
    <AskConversation
      session={session}
      draft={draft}
      onDraftChange={(value) => {
        setDraft(value);
        if (validationError) setValidationError(null);
      }}
      validationError={validationError}
      countdown={status.kind === "rate-limited" ? formatCountdown(status.until - now) : null}
      announcement={announcement}
      inputRef={inputRef}
      titleId={titleId}
      onSubmit={() => ask(draft)}
      onSuggested={(question) => ask(question, "suggested_question")}
      onStop={stop}
      onRetry={() => status.kind === "failed" && ask(status.question)}
      onChipFollow={wide ? undefined : () => minimize(false)}
      headerAction={
        wide ? undefined : (
          <button
            type="button"
            onClick={() => minimize()}
            className="-mt-3 -mr-2 inline-flex min-h-11 items-center px-2 font-mono text-ui text-text-primary"
          >
            <span aria-hidden="true">⌄&nbsp;</span>Minimize
          </button>
        )
      }
    />
  );

  const lastQuestion =
    status.kind === "pending" || status.kind === "failed"
      ? status.question
      : session.exchanges.at(-1)?.question;

  return (
    // The marker exists from the first HTML, so the body reserves the dock's room before hydration
    // (globals.css): nothing moves when the dock appears.
    <div data-ask-dock="" data-print="hide">
      {isClient &&
        (wide ? (
          <aside
            aria-labelledby={titleId}
            className="fixed top-6 right-6 bottom-6 z-20 w-[400px] overflow-hidden rounded-md border border-text-primary bg-bg-surface"
          >
            {conversation}
          </aside>
        ) : (
          <>
            {lastQuestion ? (
              <div className={barClass}>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="font-mono text-caption text-accent-primary uppercase">
                    § Ask this document
                  </p>
                  <p className="truncate font-mono text-caption text-text-primary">
                    <span aria-hidden="true">&gt; </span>
                    {lastQuestion}
                  </p>
                </div>
                <button
                  ref={barButtonRef}
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary hover:bg-bg-subtle"
                >
                  <span aria-hidden="true">↑&nbsp;</span>Expand
                </button>
              </div>
            ) : (
              <div className={barClass}>
                <button
                  ref={barButtonRef}
                  type="button"
                  onClick={() => {
                    entryRef.current = "floating";
                    setSheetOpen(true);
                  }}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-sm bg-text-primary px-4 font-mono text-ui text-on-ink"
                >
                  Ask this document
                </button>
              </div>
            )}
            <dialog
              ref={dialogRef}
              aria-labelledby={titleId}
              onClose={onSheetClose}
              className="fixed inset-x-0 top-auto bottom-0 m-0 h-[calc(100dvh-4rem)] md:h-[min(calc(100dvh-4rem),46rem)] max-h-none w-full max-w-none rounded-t-md border border-text-primary bg-bg-surface p-0 text-text-primary backdrop:bg-text-primary/40"
            >
              <div className="flex h-full flex-col">
                <div
                  aria-hidden="true"
                  className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-sm bg-border-strong"
                />
                <div className="min-h-0 flex-1">{sheetOpen && conversation}</div>
              </div>
            </dialog>
          </>
        ))}
    </div>
  );
}
