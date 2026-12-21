import { citableIdsOf } from "../domain/citable-ids";
import type { CvContent } from "../domain/cv-content.schema";
import { type CvSection, cvSectionsOf, PAGE_ANCHORS } from "./cv-sections";
import { formatMonth, formatPeriod } from "./format-period";

export type ViewMode = "summary" | "deep";

/**
 * `?view=` selector. Anything other than `deep` falls back to `summary`; a repeated param
 * (`?view=deep&view=x`) is an array and the first value wins.
 */
export function parseViewParam(value: string | string[] | undefined): ViewMode {
  const first = Array.isArray(value) ? value[0] : value;
  return first === "deep" ? "deep" : "summary";
}

/** Figure and caption of the "built in Nh" stat, resolved from git at build time (A-02). */
export type BuildStat = { figure: string; caption: string };

/**
 * The only shape of the CV that may cross into a Client Component. Plain JSON, and the email
 * is split so the literal address never appears in the payload (A-03).
 */
export type CvView = {
  name: string;
  role: string;
  summary: string;
  availability: string;
  documentId: string;
  city: string;
  /** IANA zone of the owner; the widget derives the current offset and clock from it. */
  timezone: string;
  emailParts: { user: string; domain: string };
  linkedinUrl: string;
  /** `href` only on the build stat: it opens "How this was built" (E02). */
  impactStats: { id: string; figure: string; caption: string; href?: string }[];
  highlights: { n: number; text: string; href: string }[];
  stack: { id: string; group: string; items: string[] }[];
  experience: {
    id: string;
    company: string;
    title: string;
    period: string;
    location: string;
    bullets: string[];
    tech: string[];
    note?: string;
  }[];
  education: {
    id: string;
    institution: string;
    degree: string;
    status: "completed" | "not-completed" | "in-progress";
    period: string;
  }[];
  languages: { name: string; level: string }[];
  certifications: { id: string; name: string; issuer: string; date: string }[];
  /** The deep view's sections in order, with their `§n` numbers and `#s<n>` anchors. */
  sections: CvSection[];
  /**
   * Every anchor target of the page and the view that shows it. The toggle validates a `#hash`
   * against these ids and opens that view (an anchor both views show keeps the current one).
   */
  anchors: { id: string; view: AnchorView }[];
};

/** Where an anchor is visible: in one view only, or in the part of the page both views share. */
export type AnchorView = ViewMode | "both";

function splitEmail(email: string): { user: string; domain: string } {
  const at = email.lastIndexOf("@");
  return { user: email.slice(0, at), domain: email.slice(at + 1) };
}

/** Route of the build appendix (E02); the build stat links to it. */
export const HOW_THIS_WAS_BUILT_PATH = "/how-this-was-built";

export function toCvView(cv: CvContent, build: BuildStat | null): CvView {
  const sections = cvSectionsOf(cv);
  return {
    name: cv.name,
    role: cv.role,
    summary: cv.summary,
    availability: cv.availability,
    documentId: cv.documentId,
    city: cv.location.city,
    timezone: cv.location.timezone,
    emailParts: splitEmail(cv.contact.email),
    linkedinUrl: cv.contact.linkedinUrl,
    impactStats: cv.impactStats.flatMap((stat) => {
      if (stat.kind === "static") {
        return [{ id: stat.id, figure: stat.figure, caption: stat.caption }];
      }
      return build
        ? [
            {
              id: stat.id,
              figure: build.figure,
              caption: build.caption,
              href: HOW_THIS_WAS_BUILT_PATH,
            },
          ]
        : [];
    }),
    highlights: cv.highlights.map((highlight, index) => ({
      n: index + 1,
      text: highlight.text,
      href: `#${highlight.sectionId}`,
    })),
    stack: cv.skills.map((group) => ({
      id: group.id,
      group: group.group,
      items: [...group.items],
    })),
    experience: cv.experience.map((item) => ({
      id: item.id,
      company: item.company,
      title: item.title,
      period: formatPeriod(item.start, item.end),
      location: item.location,
      bullets: [...item.bullets],
      tech: [...item.tech],
      ...(item.note === undefined ? {} : { note: item.note }),
    })),
    education: cv.education.map((item) => ({
      id: item.id,
      institution: item.institution,
      degree: item.degree,
      status: item.status,
      period: formatPeriod(item.start, item.end),
    })),
    languages: cv.languages.map((language) => ({ name: language.name, level: language.level })),
    certifications: cv.certifications.map((item) => ({
      id: item.id,
      name: item.name,
      issuer: item.issuer,
      date: formatMonth(item.date),
    })),
    sections,
    anchors: [
      ...[...citableIdsOf(cv), ...sections.map((section) => section.anchor)].map((id) => ({
        id,
        view: "deep" as const,
      })),
      { id: PAGE_ANCHORS.profile, view: "both" },
      { id: PAGE_ANCHORS.availability, view: "both" },
      { id: PAGE_ANCHORS.keyFigures, view: "summary" },
    ],
  };
}
