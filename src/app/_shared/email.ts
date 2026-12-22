export type EmailParts = { user: string; domain: string };

const SUBJECT = "Your CV — let's talk";

/** Only ever called in the browser: the literal address must not be in the served HTML (A-03). */
export function assembleEmail({ user, domain }: EmailParts): string {
  return `${user}@${domain}`;
}

/** Readable form for visitors without JavaScript: `user [at] domain [dot] tld`. */
export function obfuscatedEmail({ user, domain }: EmailParts): string {
  return `${user} [at] ${domain.replaceAll(".", " [dot] ")}`;
}

export function mailtoHref(parts: EmailParts, subject: string = SUBJECT): string {
  // encodeURIComponent leaves `'` alone; encode it so the subject survives any mail client.
  const encoded = encodeURIComponent(subject).replaceAll("'", "%27");
  return `mailto:${assembleEmail(parts)}?subject=${encoded}`;
}
