"use client";

import { outlineButton } from "../../_shared/button-styles";
import { useIsClient } from "../../_shared/use-is-client";
import { openAsk } from "../_lib/ask-events";

const base = "inline-flex min-h-11 items-center rounded-sm px-4 font-mono text-ui md:min-h-10";
const primary = `${base} bg-text-primary text-on-ink`;
const secondary = outlineButton;

/**
 * Real buttons exist only in the browser: without JavaScript they would do nothing. "Ask this
 * document" opens the Ask dock (E03); Job Fit arrives with E04, so its button stays disabled.
 *
 * Before hydration (and for the whole life of a no-JS page that supports `scripting: none`)
 * invisible placeholders with the same text reserve the exact space, so Email and LinkedIn do
 * not jump when the buttons appear (CLS). They are hidden from assistive tech and from the
 * accessibility tree, and removed by CSS when scripting is off (see globals.css).
 */
export function InteractiveCtas() {
  if (!useIsClient()) {
    return (
      <>
        <span aria-hidden="true" className={`${primary} js-placeholder invisible`}>
          Ask this document
        </span>
        <span aria-hidden="true" className={`${secondary} js-placeholder invisible`}>
          Check fit with your role
        </span>
      </>
    );
  }
  return (
    <>
      <button type="button" onClick={() => openAsk("hero")} className={primary}>
        Ask this document
      </button>
      <button
        type="button"
        disabled
        title="Coming soon"
        className={`${secondary} disabled:cursor-not-allowed disabled:opacity-60`}
      >
        Check fit with your role
      </button>
    </>
  );
}
