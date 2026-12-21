import type { CvContent } from "../domain/cv-content.schema";

export type CvSectionKey = "experience" | "education" | "skills" | "languages" | "certifications";

/**
 * Anchors outside the `§n` sections (#98): the header and the DocMeta strip, which both views
 * show, and the key figures, which only the summary view shows. Ask cites each one separately,
 * so a chip lands where the cited fact is visible.
 */
export const PAGE_ANCHORS = {
  profile: "profile",
  availability: "availability",
  keyFigures: "key-figures",
} as const;

/** A deep-view section, headed `§<number> — <title>` and anchored at `#<anchor>`. */
export type CvSection = { key: CvSectionKey; title: string; number: number; anchor: string };

const ORDER: readonly { key: CvSectionKey; title: string; shown: (cv: CvContent) => boolean }[] = [
  { key: "experience", title: "Experience", shown: () => true },
  { key: "education", title: "Education", shown: () => true },
  { key: "skills", title: "Skills", shown: () => true },
  { key: "languages", title: "Languages", shown: () => true },
  { key: "certifications", title: "Certifications", shown: (cv) => cv.certifications.length > 0 },
];

/**
 * The single source of the deep view's section order and `§n` numbers. The deep view renders
 * its headings and `#s<n>` anchors from it, and Ask numbers its citation chips with it. An
 * optional section with nothing to show is skipped, and the numbering closes the gap.
 */
export function cvSectionsOf(cv: CvContent): CvSection[] {
  return ORDER.filter((section) => section.shown(cv)).map(({ key, title }, index) => ({
    key,
    title,
    number: index + 1,
    anchor: `s${index + 1}`,
  }));
}
