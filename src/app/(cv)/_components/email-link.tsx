"use client";

import { useIsClient } from "./use-is-client";

type EmailLinkProps = { user: string; domain: string };

const className =
  "inline-flex min-h-11 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary md:min-h-10";

/**
 * A-03: the address is assembled in the browser, so it is never literal in the HTML. The server
 * renders the same-size "Email" label without a link (no layout shift on hydration); the
 * readable "user [at] domain [dot] tld" form for visitors without JavaScript is in the
 * <noscript> of PrimaryCtas.
 */
export function EmailLink({ user, domain }: EmailLinkProps) {
  if (!useIsClient()) return <span className={className}>Email</span>;
  return (
    <a className={`${className} hover:bg-bg-subtle`} href={`mailto:${user}@${domain}`}>
      Email
    </a>
  );
}
