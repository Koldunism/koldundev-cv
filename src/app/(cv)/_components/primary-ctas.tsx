import type { CvView } from "@/modules/profile/application/cv-view";
import { obfuscatedEmail } from "../_lib/email";
import { ContactActions } from "./contact-actions";
import { InteractiveCtas } from "./interactive-ctas";

export function PrimaryCtas({ view }: { view: CvView }) {
  return (
    <div data-print="hide" className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <InteractiveCtas />
        <ContactActions emailParts={view.emailParts} linkedinUrl={view.linkedinUrl} />
      </div>
      <noscript>
        <p className="font-mono text-caption text-text-muted">
          Interactive features need JavaScript. The full CV is below.
        </p>
        <p className="font-mono text-caption text-text-muted">
          Email: {obfuscatedEmail(view.emailParts)}
        </p>
      </noscript>
    </div>
  );
}
