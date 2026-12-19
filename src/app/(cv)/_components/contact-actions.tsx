"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/shared/analytics/track";
import { assembleEmail, type EmailParts, mailtoHref } from "../_lib/email";
import { useIsClient } from "./use-is-client";

const FEEDBACK_MS = 2000;

const base =
  "inline-flex min-h-11 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary md:min-h-10";
const interactive = `${base} hover:bg-bg-subtle`;

type ContactActionsProps = { emailParts: EmailParts; linkedinUrl: string };

/**
 * Email, Copy email and LinkedIn. A-03: the address is assembled in the browser, so it is never
 * literal in the served HTML. Before hydration the Email and Copy controls are same-size,
 * inert placeholders (no layout shift); without JavaScript the readable form is in the
 * `<noscript>` of PrimaryCtas. The label of Copy keeps its width while it flips to "Copied ✓".
 */
export function ContactActions({ emailParts, linkedinUrl }: ContactActionsProps) {
  const isClient = useIsClient();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  // One timer for the whole component: every click restarts it instead of stacking messages.
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copyEmail() {
    track("contact_clicked", { channel: "email" });
    try {
      // `clipboard` is missing on insecure origins and old browsers.
      await navigator.clipboard.writeText(assembleEmail(emailParts));
    } catch {
      window.clearTimeout(timer.current);
      setCopied(false);
      setFailed(true);
      return;
    }
    setFailed(false);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), FEEDBACK_MS);
  }

  return (
    <>
      {isClient ? (
        <>
          <a
            className={interactive}
            href={mailtoHref(emailParts)}
            onClick={() => track("contact_clicked", { channel: "email" })}
          >
            Email
          </a>
          <button
            type="button"
            className={`${interactive} min-w-[8.5rem] justify-center`}
            onClick={copyEmail}
          >
            {copied ? "Copied ✓" : "Copy email"}
          </button>
          {/* Always mounted, so screen readers announce the change (the button label alone is not live). */}
          <span role="status" className="sr-only">
            {copied ? "Email copied to clipboard" : ""}
          </span>
        </>
      ) : (
        <>
          <span className={base}>Email</span>
          <span
            aria-hidden="true"
            className={`${base} js-placeholder invisible min-w-[8.5rem] justify-center`}
          >
            Copy email
          </span>
        </>
      )}
      <a
        href={linkedinUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={interactive}
        onClick={() => track("contact_clicked", { channel: "linkedin" })}
      >
        LinkedIn
      </a>
      {failed ? (
        <p role="alert" className="basis-full font-mono text-caption text-text-muted">
          Couldn't copy — select the address above:{" "}
          <span className="select-all text-text-primary">{assembleEmail(emailParts)}</span>
        </p>
      ) : null}
    </>
  );
}
