export type CitationTarget = { sectionId: string; label: string };

/** Valid citation targets, keyed by the document title the LLM echoes back. */
export type CitationIndex = ReadonlyMap<string, CitationTarget>;

export function citationIndexOf(
  documents: readonly { title: string; sectionId: string; label: string }[],
): CitationIndex {
  return new Map(
    documents.map((doc) => [doc.title, { sectionId: doc.sectionId, label: doc.label }]),
  );
}

/**
 * Maps a citation from the LLM to a section of the page. Unknown titles are dropped (US-01 #5)
 * and a section already cited in this answer is not emitted twice.
 */
export function mapCitation(
  documentTitle: string | null | undefined,
  index: CitationIndex,
  alreadyCited: ReadonlySet<string>,
): CitationTarget | null {
  if (!documentTitle) return null;
  const target = index.get(documentTitle);
  if (!target || alreadyCited.has(target.sectionId)) return null;
  return target;
}
