"use client";

import { type FormEvent, useCallback, useEffect, useId, useReducer, useRef, useState } from "react";
import { track } from "@/shared/analytics/track";
import {
  JOB_DESCRIPTION_MAX_CHARS,
  jobDescriptionLength,
  validateJobDescription,
} from "@/shared/contracts/job-fit";
import { panelOutlineButton, primaryButton } from "../../../_shared/button-styles";
import { type EmailParts, mailtoHref } from "../../../_shared/email";
import { useIsClient } from "../../../_shared/use-is-client";
import { formatCountdown, openAsk } from "../../_lib/ask-events";
import { requestJobFit } from "../../_lib/job-fit-client";
import { onOpenJobFit } from "../../_lib/job-fit-events";
import { INITIAL_JOB_FIT, isSlow, jobFitReducer } from "../../_lib/job-fit-session";
import { Notice } from "../ask/rate-limit-notice";
import { JobFitResult } from "./job-fit-result";

const EMAIL_SUBJECT = "About your fit for a role";
const LOADING_MESSAGE = "Reading the requirements… mapping evidence…";
const SLOW_MESSAGE = "Taking longer than usual…";

/**
 * Job Fit (E-04, Penpot `E04 · Job Fit`): a modal drawer over the CV — 720px on wide screens, a
 * full-screen sheet below. The pasted text and the result live in memory only; following a
 * citation closes the drawer and leaves a "Back to Job Fit results" button to reopen it.
 */
export function JobFitDrawer({ emailParts }: { emailParts: EmailParts }) {
  const isClient = useIsClient();
  const id = useId();
  const [status, dispatch] = useReducer(jobFitReducer, INITIAL_JOB_FIT);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [returnable, setReturnable] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  // Set when an analysis answers: once the result is on screen, the summary takes the focus.
  const focusSummaryRef = useRef(false);

  useEffect(
    () =>
      onOpenJobFit(() => {
        setReturnable(false);
        setOpen(true);
      }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      (summaryRef.current ?? textareaRef.current)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // A clock only while something counts: the slow notice and the rate-limit countdown.
  const ticking = status.kind === "loading" || status.kind === "rate-limited";
  useEffect(() => {
    if (!ticking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [ticking]);

  useEffect(() => {
    if (status.kind === "rate-limited" && now >= status.until) dispatch({ type: "expire" });
  }, [now, status]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  useEffect(() => {
    if (status.kind === "result" && focusSummaryRef.current) {
      focusSummaryRef.current = false;
      summaryRef.current?.focus();
    }
  }, [status]);

  const analyze = useCallback(async () => {
    if (controllerRef.current) return;
    const check = validateJobDescription(text);
    if (!check.ok) {
      dispatch({ type: "invalid", message: check.message });
      textareaRef.current?.focus();
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    const started = Date.now();
    setNow(started);
    dispatch({ type: "start", now: started });
    try {
      const result = await requestJobFit(text, controller.signal);
      if (result.kind === "ok") {
        const { summary } = result.response;
        dispatch({ type: "succeed", response: result.response });
        track("job_fit_completed", {
          requirements_count: summary.total,
          // "With evidence", as the headline counts it: partials included.
          matched_count: summary.matched + summary.partial,
          gap_count: summary.gap,
          latency_ms: result.response.latencyMs,
        });
        focusSummaryRef.current = true;
      } else {
        dispatch({
          type: "fail",
          code: result.code,
          retryAfterSec: result.retryAfterSec,
          now: Date.now(),
        });
        if (result.code === "RATE_LIMITED" || result.code === "BUDGET_EXHAUSTED") {
          track("chat_rate_limited", { feature: "job_fit" });
        }
      }
    } catch {
      // Cancelled: the reducer is already back on the form.
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, [text]);

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    dispatch({ type: "cancel" });
    textareaRef.current?.focus();
  }

  function edit() {
    dispatch({ type: "edit" });
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void analyze();
  }

  /** Closes the modal now, so what comes next (the cited anchor, Ask) is not under it. */
  const closeNow = () => {
    dialogRef.current?.close();
    setOpen(false);
  };

  const followCitation = () => {
    setReturnable(true);
    closeNow();
  };

  const loading = status.kind === "loading";
  const blocked = status.kind === "rate-limited" || status.kind === "budget";
  const slow = isSlow(status, now);
  const errorMessage =
    status.kind === "invalid"
      ? status.message
      : status.kind === "not-a-job-description"
        ? "I couldn't find job requirements in that text. Paste a job description to compare."
        : null;
  // The same count the server checks, so the counter never turns red on text it accepts.
  const length = jobDescriptionLength(text);
  const tooLong = length > JOB_DESCRIPTION_MAX_CHARS;
  // Progress only: errors are announced by their own visible text (role="alert").
  const announcement = loading ? (slow ? SLOW_MESSAGE : LOADING_MESSAGE) : "";

  if (!isClient) return null;

  return (
    <div data-print="hide">
      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        onClose={() => setOpen(false)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-text-primary bg-bg-surface p-0 text-text-primary backdrop:bg-text-primary/40 xl:left-auto xl:w-[720px] xl:border-l"
      >
        <div className="relative flex h-full flex-col overflow-y-auto overscroll-contain">
          <header className="flex flex-col gap-2 border-b border-border-default px-5 pt-4 pb-5 md:px-8 md:pt-6">
            <div className="flex items-start justify-between gap-4">
              <p className="pt-3 font-mono text-caption text-accent-primary uppercase">§ Job Fit</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="-mr-2 inline-flex min-h-11 items-center px-2 font-mono text-ui text-text-primary underline"
              >
                Close<span aria-hidden="true">&nbsp;✕</span>
              </button>
            </div>
            <h2 id={`${id}-title`} className="font-serif text-h3">
              Check fit with your role
            </h2>
            <p className="font-mono text-caption text-text-secondary">
              Paste the job description. You'll get each requirement mapped to evidence from my CV,
              including honest gaps. The text is analyzed once and <strong>not stored</strong>.
            </p>
          </header>

          <div className="flex flex-col gap-4 px-5 pt-6 pb-8 md:px-8">
            {status.kind === "result" ? (
              <JobFitResult
                response={status.response}
                chars={length}
                summaryRef={summaryRef}
                mailto={mailtoHref(emailParts, EMAIL_SUBJECT)}
                onEdit={edit}
                onFollow={followCitation}
                onFollowUp={() => {
                  closeNow();
                  openAsk("job_fit");
                }}
                onEmail={() => track("contact_clicked", { channel: "email" })}
              />
            ) : (
              <form onSubmit={submit} noValidate className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-4">
                  <label htmlFor={`${id}-text`} className="font-mono text-ui">
                    Job description
                  </label>
                  <span
                    aria-hidden="true"
                    className={`font-mono text-caption tabular-nums ${tooLong ? "text-status-danger" : "text-text-muted"}`}
                  >
                    {length.toLocaleString("en-US")} /{" "}
                    {JOB_DESCRIPTION_MAX_CHARS.toLocaleString("en-US")}
                  </span>
                </div>
                <textarea
                  ref={textareaRef}
                  id={`${id}-text`}
                  value={text}
                  readOnly={loading}
                  disabled={blocked}
                  placeholder="Paste the full job description (responsibilities + requirements)…"
                  aria-invalid={errorMessage ? true : undefined}
                  aria-describedby={errorMessage ? `${id}-error` : undefined}
                  onChange={(event) => {
                    setText(event.target.value);
                    if (status.kind === "invalid" || status.kind === "not-a-job-description") {
                      dispatch({ type: "edit" });
                    }
                  }}
                  className={`h-56 w-full resize-y rounded-sm border bg-bg-surface p-3 font-serif text-body text-text-primary placeholder:text-text-muted read-only:opacity-60 disabled:cursor-not-allowed disabled:opacity-60 md:h-60 ${
                    errorMessage ? "border-2 border-status-danger" : "border-border-strong"
                  }`}
                />
                {errorMessage && (
                  <p
                    id={`${id}-error`}
                    role="alert"
                    className="font-mono text-caption text-status-danger"
                  >
                    <span aria-hidden="true">✕ </span>
                    {errorMessage}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button type="submit" disabled={loading || blocked} className={primaryButton}>
                    {loading ? "Analyzing…" : "Analyze"}
                  </button>
                  {loading && slow && (
                    <button type="button" onClick={cancel} className={panelOutlineButton}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            {loading && (
              <div aria-hidden="true" className="flex flex-col gap-2 pt-2">
                <p className="font-mono text-caption text-text-secondary">
                  {slow ? SLOW_MESSAGE : LOADING_MESSAGE}
                </p>
                {Array.from({ length: 6 }, (_, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed skeleton rows.
                  <div key={index} className="h-12 w-full bg-bg-subtle" />
                ))}
              </div>
            )}

            {status.kind === "failed" && (
              <Notice tone="danger" icon="✕" title="The analysis failed">
                <p className="font-serif text-body">
                  The analysis failed on my side. Your text is still here.
                </p>
                <button
                  type="button"
                  onClick={() => void analyze()}
                  className={`${panelOutlineButton} w-fit`}
                >
                  Retry
                </button>
              </Notice>
            )}
            {status.kind === "rate-limited" && (
              <Notice tone="warning" icon="◐" title="Job Fit limit reached">
                <p className="font-serif text-body">
                  Job Fit is limited to 3 analyses per hour. Try again in{" "}
                  <span className="tabular-nums">{formatCountdown(status.until - now)}</span>.
                </p>
              </Notice>
            )}
            {status.kind === "budget" && (
              <Notice tone="ink" icon="●" title="Job Fit is resting for today">
                <p className="font-serif text-body">
                  Job Fit is resting for today (daily budget reached).
                </p>
              </Notice>
            )}
          </div>

          <div aria-live="polite" className="sr-only">
            {announcement}
          </div>
        </div>
      </dialog>

      {returnable && !open && status.kind === "result" && (
        <button
          type="button"
          onClick={() => {
            setReturnable(false);
            setOpen(true);
          }}
          className="fixed bottom-[5.5rem] left-5 z-30 inline-flex min-h-11 items-center rounded-sm bg-text-primary px-4 font-mono text-ui text-on-ink xl:bottom-8 xl:left-16"
        >
          <span aria-hidden="true">↩&nbsp;</span>Back to Job Fit results
        </button>
      )}
    </div>
  );
}
