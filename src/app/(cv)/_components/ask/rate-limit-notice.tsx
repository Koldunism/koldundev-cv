import type { ReactNode } from "react";

type NoticeProps = {
  tone: "danger" | "warning" | "ink";
  icon: string;
  title: string;
  children: ReactNode;
};

const TONES = {
  danger: { border: "border-status-danger", text: "text-status-danger" },
  warning: { border: "border-status-warning", text: "text-status-warning" },
  ink: { border: "border-text-primary", text: "text-text-primary" },
} as const;

/** Bordered note of the thread: error, rate limit and daily budget share this shape (Penpot). */
export function Notice({ tone, icon, title, children }: NoticeProps) {
  const colors = TONES[tone];
  return (
    <div role="status" className={`flex flex-col gap-2 border-l-2 py-1 pl-4 ${colors.border}`}>
      <p className={`font-mono text-ui ${colors.text}`}>
        <span aria-hidden="true">{icon}&nbsp;</span>
        {title}
      </p>
      {children}
    </div>
  );
}

/** 429 (US-03): the countdown comes from Retry-After; the input is disabled meanwhile. */
export function RateLimitNotice({ countdown }: { countdown: string }) {
  return (
    <Notice tone="warning" icon="◐" title="Question limit reached">
      <p className="font-serif text-body">
        You've reached the question limit for now. Try again in{" "}
        <span className="tabular-nums">{countdown}</span>, or read the full CV below.
      </p>
    </Notice>
  );
}

/** 503 (US-03): the global daily budget is spent; Ask comes back at 00:00 UTC. */
export function BudgetNotice() {
  return (
    <Notice tone="ink" icon="●" title="Ask is resting for today">
      <p className="font-serif text-body">
        Ask is resting for today (daily budget reached). The full CV and Job Fit's evidence are
        below.
      </p>
    </Notice>
  );
}
