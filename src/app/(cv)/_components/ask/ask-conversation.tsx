"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, type RefObject, useEffect, useRef } from "react";
import { QUESTION_MAX_CHARS } from "@/shared/contracts/ask";
import type { AskSession, Citation, Exchange } from "../../_lib/ask-session";
import { CitationChip } from "./citation-chip";
import { BudgetNotice, Notice, RateLimitNotice } from "./rate-limit-notice";

/** A-06: the three questions offered before the first one. */
export const SUGGESTED_QUESTIONS = [
  "Has he led engineering teams?",
  "What did he build at Santander?",
  "Is he open to remote or hybrid roles?",
] as const;

const primaryButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm bg-text-primary px-4 font-mono text-ui text-on-ink disabled:cursor-not-allowed disabled:bg-border-strong";
const outlineButton =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm border border-border-strong bg-bg-surface px-4 font-mono text-ui text-text-primary hover:bg-bg-subtle";

export type AskConversationProps = {
  session: AskSession;
  draft: string;
  onDraftChange: (value: string) => void;
  validationError: string | null;
  countdown: string | null;
  /** Text read once by screen readers when an answer is complete. */
  announcement: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onSubmit: () => void;
  onSuggested: (question: string) => void;
  onStop: () => void;
  onRetry: () => void;
  onChipFollow?: () => void;
  /** "Minimize" in the bottom sheet; nothing in the desktop aside. */
  headerAction?: ReactNode;
  /** Wide sheet (tablet): the subtitle fits on one line. */
  titleId: string;
};

function Meta({ exchange }: { exchange: Exchange }) {
  const sources = exchange.citations.length;
  return (
    <p className="font-mono text-caption text-text-muted">
      {(exchange.latencyMs / 1000).toFixed(1)} s · {sources} {sources === 1 ? "source" : "sources"}
    </p>
  );
}

function Chips({ citations, onFollow }: { citations: Citation[]; onFollow?: () => void }) {
  if (citations.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {citations.map((citation) => (
        <li key={citation.sectionId}>
          <CitationChip citation={citation} onFollow={onFollow} />
        </li>
      ))}
    </ul>
  );
}

function QuestionLine({ text }: { text: string }) {
  return (
    <p className="font-mono text-ui break-words text-text-primary">
      <span aria-hidden="true">&gt; </span>
      {text}
    </p>
  );
}

/** The model's text is rendered as text: React escapes it, never `dangerouslySetInnerHTML`. */
function AnswerText({ text }: { text: string }) {
  return <p className="font-serif text-body whitespace-pre-line break-words">{text}</p>;
}

/**
 * Header, thread and question form of "Ask this document" (Penpot `E03 · Ask`). Purely
 * presentational: AskDock owns the session and decides whether it sits in the desktop aside or in
 * the bottom sheet.
 */
export function AskConversation(props: AskConversationProps) {
  const { session, draft, validationError, countdown, inputRef, titleId } = props;
  const { status, exchanges } = session;
  const threadRef = useRef<HTMLDivElement>(null);
  const blocked = status.kind === "rate-limited" || status.kind === "budget";
  const pending = status.kind === "pending";
  const empty = exchanges.length === 0 && (status.kind === "idle" || status.kind === "failed");
  const showSuggestions = exchanges.length === 0 && status.kind === "idle";
  const tooLong = draft.length > QUESTION_MAX_CHARS;

  // Follow the answer while it streams, the way a reader would.
  const streamed = status.kind === "pending" ? status.text.length : 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll whenever the thread grows.
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [exchanges.length, streamed, status.kind]);

  function submit(event: FormEvent) {
    event.preventDefault();
    props.onSubmit();
  }

  const placeholder =
    status.kind === "rate-limited"
      ? `Questions paused — ${countdown ?? ""}`
      : status.kind === "budget"
        ? "Back tomorrow (00:00 UTC)"
        : "Ask about experience, stack…";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col gap-2 border-b border-border-default p-6">
        <div className="flex items-start justify-between gap-4">
          <p className="font-mono text-caption text-accent-primary uppercase">
            § Ask this document
          </p>
          {props.headerAction}
        </div>
        <h2 id={titleId} className="font-serif text-h3">
          Ask this document
        </h2>
        <p className="font-mono text-caption text-text-secondary">
          Answers come only from my verified CV data, and each one cites its source.
        </p>
      </header>

      <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
        <div className={`flex min-h-full flex-col gap-6 ${empty ? "" : "justify-end"}`}>
          {showSuggestions && (
            <section aria-labelledby={`${titleId}-suggested`} className="flex flex-col gap-4">
              <h3
                id={`${titleId}-suggested`}
                className="font-mono text-caption text-text-muted uppercase"
              >
                Suggested questions
              </h3>
              <ul className="flex flex-col gap-2">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <li key={question}>
                    <button
                      type="button"
                      onClick={() => props.onSuggested(question)}
                      className="flex min-h-10 w-full items-center rounded-sm border border-border-strong px-3 text-left font-mono text-caption text-text-primary hover:bg-bg-subtle"
                    >
                      <span aria-hidden="true">→&nbsp;</span>
                      {question}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {exchanges.map((exchange, index) => (
            // Exchanges are only ever appended: the index is a stable key.
            // biome-ignore lint/suspicious/noArrayIndexKey: append-only list.
            <article key={index} className="flex flex-col gap-3">
              <QuestionLine text={exchange.question} />
              <AnswerText text={exchange.answer} />
              <Chips citations={exchange.citations} onFollow={props.onChipFollow} />
              {!exchange.refused && <Meta exchange={exchange} />}
            </article>
          ))}

          {status.kind === "pending" && (
            <article aria-busy="true" className="flex flex-col gap-3">
              <QuestionLine text={status.question} />
              {status.text === "" ? (
                <div className="flex flex-col gap-2" aria-hidden="true">
                  <div className="h-3.5 w-full bg-bg-subtle" />
                  <div className="h-3.5 w-3/5 bg-bg-subtle" />
                </div>
              ) : (
                <AnswerText text={status.text} />
              )}
              <Chips citations={status.citations} onFollow={props.onChipFollow} />
              {status.slow && (
                <p className="font-mono text-caption text-text-muted">Still thinking…</p>
              )}
            </article>
          )}

          {status.kind === "failed" && (
            <article className="flex flex-col gap-3">
              <QuestionLine text={status.question} />
              <Notice tone="danger" icon="✕" title="Something went wrong">
                <p className="font-serif text-body">
                  Something went wrong on my side. Your question is still here.
                </p>
                <button type="button" onClick={props.onRetry} className={`${outlineButton} w-fit`}>
                  Retry
                </button>
              </Notice>
            </article>
          )}

          {status.kind === "rate-limited" && <RateLimitNotice countdown={countdown ?? ""} />}
          {status.kind === "budget" && <BudgetNotice />}
        </div>
      </div>

      <div aria-live="polite" className="sr-only">
        {props.announcement}
      </div>

      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-2 border-t border-border-default p-6"
      >
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor={`${titleId}-input`} className="font-mono text-ui">
            Your question
          </label>
          <span
            aria-hidden="true"
            className={`font-mono text-caption tabular-nums ${tooLong ? "text-status-danger" : "text-text-muted"}`}
          >
            {draft.length} / {QUESTION_MAX_CHARS}
          </span>
        </div>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            id={`${titleId}-input`}
            type="text"
            autoComplete="off"
            enterKeyHint="send"
            value={blocked ? "" : draft}
            disabled={blocked}
            placeholder={placeholder}
            aria-invalid={validationError ? true : undefined}
            aria-describedby={validationError ? `${titleId}-error` : undefined}
            onChange={(event) => props.onDraftChange(event.target.value)}
            className={`min-h-11 w-full min-w-0 rounded-sm border bg-bg-surface px-3 font-serif text-body text-text-primary placeholder:text-text-muted disabled:cursor-not-allowed disabled:bg-bg-subtle ${
              validationError ? "border-2 border-status-danger" : "border-border-strong"
            }`}
          />
          {/* Distinct keys: React must not turn the clicked Stop into a submit button before the
              click's default action runs (that would send the question again). */}
          {pending ? (
            <button
              key="stop"
              type="button"
              // Stop takes Send's place: the second click of a double click on Send must not
              // cancel the question it just sent.
              onClick={(event) => {
                if (event.detail <= 1) props.onStop();
              }}
              className={outlineButton}
            >
              Stop
            </button>
          ) : (
            <button key="send" type="submit" disabled={blocked} className={primaryButton}>
              Send
            </button>
          )}
        </div>
        {validationError && (
          <p id={`${titleId}-error`} className="font-mono text-caption text-status-danger">
            <span aria-hidden="true">✕ </span>
            {validationError}
          </p>
        )}
        <p className="font-mono text-caption text-text-muted">
          Please don't include personal data. Questions are stored for up to 90 days to improve
          answers.{" "}
          <Link href="/privacy" className="text-accent-primary underline hover:text-accent-hover">
            → Privacy
          </Link>
        </p>
      </form>
    </div>
  );
}
