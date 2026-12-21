import type { CvContent } from "../domain/cv-content.schema";
import { type CvSectionKey, cvSectionsOf, PAGE_ANCHORS } from "./cv-sections";
import { formatMonth, formatPeriod } from "./format-period";

/**
 * A CV section as the LLM sees it: one custom-content document whose chunks are the smallest
 * units it can cite. `title` is the anchor id, so a citation maps back to the page. Plain data:
 * no SDK types here.
 */
export type CitationDocument = {
  sectionId: string;
  /** Chip text, numbered like the deep view (e.g. "§1.1 UBIX"). */
  label: string;
  title: string;
  chunks: string[];
};

function doc(sectionId: string, label: string, chunks: string[]): CitationDocument {
  return { sectionId, label, title: sectionId, chunks };
}

const STATUS_TEXT = {
  completed: "Status: completed.",
  "not-completed": "Status: not completed.",
  "in-progress": "Status: in progress.",
} as const;

/**
 * Serializes the CV into citable documents, numbered like the deep view's headings
 * (`cvSectionsOf`). The email, LinkedIn and anything not on the page stay out. The output is
 * deterministic: it is the cached prefix of every request.
 */
export function toCitationDocuments(cv: CvContent): CitationDocument[] {
  const sections = new Map(cvSectionsOf(cv).map((section) => [section.key, section]));
  // Only called for sections that have items, and those are always shown.
  const section = (key: CvSectionKey) => {
    const found = sections.get(key);
    if (!found) throw new Error(`The deep view has no ${key} section`);
    return found;
  };
  const n = (key: CvSectionKey) => section(key).number;

  const staticStats = cv.impactStats.flatMap((stat) =>
    stat.kind === "static" ? [`${stat.figure} ${stat.caption}.`] : [],
  );

  // One document per page block, so a citation lands where its fact is visible (#98).
  const profile = doc(PAGE_ANCHORS.profile, "Profile", [
    `${cv.name}, ${cv.role}.`,
    cv.summary,
    ...(cv.certifications.length === 0 ? ["No certifications are listed in the CV."] : []),
  ]);
  const availability = doc(PAGE_ANCHORS.availability, "Availability", [
    `Based in ${cv.location.city}.`,
    `Availability: ${cv.availability}`,
  ]);
  const keyFigures =
    staticStats.length > 0 ? [doc(PAGE_ANCHORS.keyFigures, "Key figures", staticStats)] : [];

  const experience = cv.experience.map((item, index) =>
    doc(item.id, `§${n("experience")}.${index + 1} ${item.shortName ?? item.company}`, [
      `${item.title} at ${item.company}, ${formatPeriod(item.start, item.end)}, ${item.location}.`,
      ...(item.note ? [item.note] : []),
      ...item.bullets,
      ...(item.tech.length > 0 ? [`Technologies: ${item.tech.join(", ")}.`] : []),
    ]),
  );

  const education = cv.education.map((item, index) =>
    doc(item.id, `§${n("education")}.${index + 1} ${item.institution}`, [
      `${item.degree} at ${item.institution}, ${formatPeriod(item.start, item.end)}.`,
      STATUS_TEXT[item.status],
    ]),
  );

  const skills = cv.skills.map((group, index) =>
    doc(group.id, `§${n("skills")}.${index + 1} ${group.group}`, [
      `${group.group}: ${group.items.join(", ")}.`,
    ]),
  );

  // Languages has no item ids: the whole section is one document, cited by its anchor.
  const languagesSection = section("languages");
  const languages = doc(
    languagesSection.anchor,
    `§${languagesSection.number} ${languagesSection.title}`,
    cv.languages.map((language) => `${language.name}: ${language.level}.`),
  );

  const certifications = cv.certifications.map((item, index) =>
    doc(item.id, `§${n("certifications")}.${index + 1} ${item.name}`, [
      `${item.name}, issued by ${item.issuer}, ${formatMonth(item.date)}.`,
    ]),
  );

  return [
    profile,
    availability,
    ...keyFigures,
    ...experience,
    ...education,
    ...skills,
    languages,
    ...certifications,
  ];
}
