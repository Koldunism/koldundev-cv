import { PAGE_ANCHORS } from "@/modules/profile/application/cv-sections";

type DocMetaProps = {
  /** `YYYY.MM` of the build, i.e. of the last deploy (DESIGN.md §4). */
  rev: string;
  availability: string;
  documentId: string;
  city: string;
};

/** `#availability` is the anchor of Ask citations to the city and availability (#98). */
export function DocMeta({ rev, availability, documentId, city }: DocMetaProps) {
  return (
    <div
      id={PAGE_ANCHORS.availability}
      className="flex scroll-mt-6 motion-safe:transition-colors flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-border-default pb-3 font-mono text-meta uppercase text-text-muted"
    >
      <span>
        DOC {documentId} · rev {rev}
      </span>
      <span>{city}</span>
      <span className="normal-case text-accent-primary">
        <span aria-hidden="true">● </span>
        {availability}
      </span>
    </div>
  );
}
