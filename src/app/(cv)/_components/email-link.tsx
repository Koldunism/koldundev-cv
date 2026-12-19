"use client";

import { useIsClient } from "./use-is-client";

type EmailLinkProps = { user: string; domain: string };

/**
 * A-03: the address is assembled in the browser, so it is never literal in the HTML.
 * Without JavaScript (or before hydration) it reads "user [at] domain [dot] tld".
 */
export function EmailLink({ user, domain }: EmailLinkProps) {
  const isClient = useIsClient();
  const className =
    "inline-flex min-h-11 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary md:min-h-10";

  if (!isClient) {
    return (
      <span className={className}>
        {user} [at] {domain.replaceAll(".", " [dot] ")}
      </span>
    );
  }
  return (
    <a className={`${className} hover:bg-bg-subtle`} href={`mailto:${user}@${domain}`}>
      Email
    </a>
  );
}
