"use client";

import { assembleEmail, type EmailParts } from "../../_shared/email";
import { useIsClient } from "../../_shared/use-is-client";

/**
 * The address as selectable text, so a printed copy carries it too. Assembled in the browser
 * (A-03); the same-size invisible placeholder keeps the footer from shifting on hydration.
 */
export function FooterEmail({ parts }: { parts: EmailParts }) {
  if (!useIsClient()) {
    return (
      <span aria-hidden="true" className="js-placeholder invisible">
        {`${parts.user}${"x".repeat(parts.domain.length + 1)}`}
      </span>
    );
  }
  return <span className="select-all">{assembleEmail(parts)}</span>;
}
