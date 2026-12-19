import Link from "next/link";
import { PRIVACY_FOOTER_TEXT, PRIVACY_LINK_TEXT } from "@/modules/privacy/domain/privacy-policy";

/** The one-sentence privacy statement that closes every page, with the link to the full notice. */
export function PrivacyLine() {
  return (
    <p data-testid="privacy-line" className="font-mono text-meta text-text-muted">
      {PRIVACY_FOOTER_TEXT}{" "}
      <Link href="/privacy" className="underline hover:text-text-primary">
        → {PRIVACY_LINK_TEXT}
      </Link>
    </p>
  );
}
