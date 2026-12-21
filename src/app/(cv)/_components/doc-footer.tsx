import Link from "next/link";
import { type CvView, HOW_THIS_WAS_BUILT_PATH } from "@/modules/profile/application/cv-view";
import { FooterEmail } from "../../_shared/footer-email";
import { PrivacyLine } from "../../_shared/privacy-line";

/** End of the document: id and revision, plus the contact channels as plain text. */
export function DocFooter({ view, rev }: { view: CvView; rev: string }) {
  return (
    <footer className="mx-auto mt-4 w-full max-w-[1120px] px-5 md:px-8 xl:px-16">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-border-default py-6 font-mono text-meta text-text-muted">
        <span className="uppercase">
          End of DOC {view.documentId} · rev {rev}
        </span>
        <FooterEmail parts={view.emailParts} />
        <a
          data-print-url
          href={view.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-text-primary"
        >
          LinkedIn profile
        </a>
        <Link href={HOW_THIS_WAS_BUILT_PATH} className="underline hover:text-text-primary">
          How this was built
        </Link>
      </div>
      <div className="pb-8">
        <PrivacyLine />
      </div>
    </footer>
  );
}
