import type { CvContent } from "../domain/cv-content.schema";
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

/** Anchor of the CV header (name, role, summary), shared by both views. */
export const PROFILE_SECTION_ID = "profile";

function doc(sectionId: string, label: string, chunks: string[]): CitationDocument {
  return { sectionId, label, title: sectionId, chunks };
}

const STATUS_TEXT = {
  completed: "Status: completed.",
  "not-completed": "Status: not completed.",
  "in-progress": "Status: in progress.",
} as const;

/**
 * Serializes the CV into citable documents. Section numbers follow the deep view's order
 * (deep-view.tsx): §1 Experience, §2 Education, §3 Skills, §4 Languages and, only when there are
 * any, §5 Certifications. The email, LinkedIn and anything not on the page stay out. The output is
 * deterministic: it is the cached prefix of every request.
 */
export function toCitationDocuments(cv: CvContent): CitationDocument[] {
  const staticStats = cv.impactStats.flatMap((stat) =>
    stat.kind === "static" ? [`${stat.figure} ${stat.caption}.`] : [],
  );

  const profile = doc(PROFILE_SECTION_ID, "Profile", [
    `${cv.name}, ${cv.role}.`,
    cv.summary,
    `Based in ${cv.location.city}.`,
    `Availability: ${cv.availability}`,
    ...staticStats,
    ...(cv.certifications.length === 0 ? ["No certifications are listed in the CV."] : []),
  ]);

  const experience = cv.experience.map((item, index) =>
    doc(item.id, `§1.${index + 1} ${item.shortName ?? item.company}`, [
      `${item.title} at ${item.company}, ${formatPeriod(item.start, item.end)}, ${item.location}.`,
      ...(item.note ? [item.note] : []),
      ...item.bullets,
      ...(item.tech.length > 0 ? [`Technologies: ${item.tech.join(", ")}.`] : []),
    ]),
  );

  const education = cv.education.map((item, index) =>
    doc(item.id, `§2.${index + 1} ${item.institution}`, [
      `${item.degree} at ${item.institution}, ${formatPeriod(item.start, item.end)}.`,
      STATUS_TEXT[item.status],
    ]),
  );

  const skills = cv.skills.map((group, index) =>
    doc(group.id, `§3.${index + 1} ${group.group}`, [`${group.group}: ${group.items.join(", ")}.`]),
  );

  const languages = doc(
    "s4",
    "§4 Languages",
    cv.languages.map((language) => `${language.name}: ${language.level}.`),
  );

  const certifications = cv.certifications.map((item, index) =>
    doc(item.id, `§5.${index + 1} ${item.name}`, [
      `${item.name}, issued by ${item.issuer}, ${formatMonth(item.date)}.`,
    ]),
  );

  return [profile, ...experience, ...education, ...skills, languages, ...certifications];
}
