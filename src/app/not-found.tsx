import Link from "next/link";
import { actionClass, ErrorPageShell } from "./_shared/error-page-shell";

export default function NotFound() {
  return (
    <ErrorPageShell title="§404 — This section doesn't exist.">
      <Link href="/" className={actionClass}>
        → Back to the document
      </Link>
    </ErrorPageShell>
  );
}
