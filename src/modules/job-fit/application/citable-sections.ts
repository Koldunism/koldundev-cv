import type { CitationDocument } from "@/modules/profile/application/to-citation-documents";
import type { CitableSection } from "../domain/fit-assessment";

/** The sections Job Fit may cite: the same documents (and chip labels) Ask cites. */
export function citableSectionsOf(documents: readonly CitationDocument[]): CitableSection[] {
  return documents.map((doc) => ({
    sectionId: doc.sectionId,
    label: doc.label,
    text: doc.chunks.join("\n"),
  }));
}
