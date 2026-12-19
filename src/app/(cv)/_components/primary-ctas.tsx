import type { CvView } from "@/modules/profile/application/cv-view";
import { EmailLink } from "./email-link";
import { InteractiveCtas } from "./interactive-ctas";

export function PrimaryCtas({ view }: { view: CvView }) {
  const { user, domain } = view.emailParts;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <InteractiveCtas />
        <EmailLink user={user} domain={domain} />
        <a
          href={view.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary hover:bg-bg-subtle md:min-h-10"
        >
          LinkedIn
        </a>
      </div>
      <noscript>
        <p className="font-mono text-caption text-text-muted">
          Interactive features need JavaScript. The full CV is below.
        </p>
        <p className="font-mono text-caption text-text-muted">
          Email: {user} [at] {domain.replaceAll(".", " [dot] ")}
        </p>
      </noscript>
    </div>
  );
}
