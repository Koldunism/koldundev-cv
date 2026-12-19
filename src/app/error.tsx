"use client";

import { ContactActions } from "./(cv)/_components/contact-actions";
import { useContact } from "./(cv)/_components/contact-context";
import { actionClass, ErrorPageShell } from "./(cv)/_components/error-page-shell";

/**
 * Deliberately ignores `error`: its message, digest and stack can name internal paths or
 * variables, and none of that may reach a visitor.
 */
export default function ErrorPage({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const contact = useContact();
  return (
    <ErrorPageShell title="Something broke on this page.">
      <button type="button" onClick={retry} className={actionClass}>
        Reload
      </button>
      {contact ? (
        <ContactActions emailParts={contact.emailParts} linkedinUrl={contact.linkedinUrl} />
      ) : null}
    </ErrorPageShell>
  );
}
