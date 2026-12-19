import type { CvContent } from "../domain/cv-content.schema";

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
  emailParts: { user: string; domain: string };
  linkedinUrl: string;
  impactStats: { id: string; figure: string; caption: string }[];
  highlights: { n: number; text: string; href: string }[];
  stack: { id: string; group: string; items: string[] }[];
};

function splitEmail(email: string): { user: string; domain: string } {
  const at = email.lastIndexOf("@");
  return { user: email.slice(0, at), domain: email.slice(at + 1) };
}

export function toCvView(cv: CvContent, build: BuildStat | null): CvView {
  return {
    name: cv.name,
    role: cv.role,
    summary: cv.summary,
    availability: cv.availability,
    emailParts: splitEmail(cv.contact.email),
    linkedinUrl: cv.contact.linkedinUrl,
    impactStats: cv.impactStats.flatMap((stat) => {
      if (stat.kind === "static") {
        return [{ id: stat.id, figure: stat.figure, caption: stat.caption }];
      }
      return build ? [{ id: stat.id, figure: build.figure, caption: build.caption }] : [];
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
  };
}
