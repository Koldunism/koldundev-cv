import { z } from "zod";

/**
 * A phone number must never reach the page, the prompt or the repo content. At least 9 digits,
 * allowing spaces, dots, hyphens and parentheses between them; dates and year ranges have 8 or
 * fewer digits and do not match.
 */
export const PHONE_PATTERN = /\+?\d(?:[\s.\-()]*\d){8,}/;

const KEBAB_CASE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Stable anchor and citation target (e.g. `exp-ubix`). */
export const SectionIdSchema = z.string().regex(KEBAB_CASE_ID).brand<"SectionId">();
export type SectionId = z.infer<typeof SectionIdSchema>;

/** Plain text only: `<` and `>` are rejected so no HTML reaches the DOM or the prompt. */
function plainText(min: number, max: number) {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((s) => !/[<>]/.test(s), "Plain text only: HTML is not allowed");
}

const YearMonthSchema = z.string().regex(YEAR_MONTH, "Expected YYYY-MM");

/** `end: null` means the item is ongoing (Present). */
function withDateRange<T extends { start: string; end: string | null }>(
  item: T,
  ctx: z.RefinementCtx,
) {
  if (item.end !== null && item.end < item.start) {
    ctx.addIssue({ code: "custom", path: ["end"], message: "End date is before start date" });
  }
}

const ExperienceSchema = z
  .strictObject({
    id: SectionIdSchema,
    company: plainText(1, 80),
    title: plainText(1, 80),
    start: YearMonthSchema,
    end: YearMonthSchema.nullable(),
    location: plainText(1, 80),
    bullets: z.array(plainText(1, 220)).min(1).max(8),
    tech: z.array(plainText(1, 40)).max(15),
    note: plainText(1, 220).optional(),
  })
  .superRefine(withDateRange);

const EducationSchema = z
  .strictObject({
    id: SectionIdSchema,
    institution: plainText(1, 80),
    degree: plainText(1, 120),
    status: z.enum(["completed", "not-completed", "in-progress"]),
    start: YearMonthSchema,
    end: YearMonthSchema.nullable(),
  })
  .superRefine(withDateRange);

const SkillGroupSchema = z.strictObject({
  id: SectionIdSchema,
  group: plainText(1, 40),
  items: z.array(plainText(1, 40)).min(1).max(20),
});

const LanguageSchema = z.strictObject({
  name: plainText(1, 40),
  level: plainText(1, 20),
});

const CertificationSchema = z.strictObject({
  id: SectionIdSchema,
  name: plainText(1, 120),
  issuer: plainText(1, 80),
  date: YearMonthSchema,
});

/** `build-hours` carries no figure: it is computed from CI data, never typed by hand. */
const ImpactStatSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("static"),
    id: SectionIdSchema,
    figure: plainText(1, 4),
    caption: plainText(1, 80),
  }),
  z.strictObject({ kind: z.literal("build-hours"), id: SectionIdSchema }),
]);

const HighlightSchema = z.strictObject({
  id: SectionIdSchema,
  text: plainText(1, 160),
  sectionId: SectionIdSchema,
});

/** An IANA zone such as `Europe/Madrid`. Fixed offsets like `UTC+1` are rejected: they drift with DST. */
const IanaTimezoneSchema = z.string().refine((zone) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(zone);
  } catch {
    return false;
  }
}, "Must be an IANA timezone such as Europe/Madrid");

const CvContentShape = z.strictObject({
  name: plainText(1, 80),
  role: plainText(1, 80),
  summary: plainText(1, 400),
  /** Identifier printed in the document header (e.g. `JGP-CV`). */
  documentId: plainText(1, 40),
  /** Where the owner is based; the current UTC offset is derived from `timezone` at runtime. */
  location: z.strictObject({ city: plainText(1, 60), timezone: IanaTimezoneSchema }),
  contact: z.strictObject({
    email: z.email(),
    linkedinUrl: z.url({ protocol: /^https$/, hostname: /^(www\.)?linkedin\.com$/ }),
  }),
  experience: z.array(ExperienceSchema).min(1).max(10),
  education: z.array(EducationSchema).min(1).max(6),
  skills: z.array(SkillGroupSchema).min(1).max(10),
  languages: z.array(LanguageSchema).min(1).max(6),
  certifications: z.array(CertificationSchema).max(10),
  impactStats: z.array(ImpactStatSchema).length(4),
  highlights: z.array(HighlightSchema).length(3),
  availability: plainText(1, 120),
});

type CvContentShape = z.infer<typeof CvContentShape>;

type IdEntry = { id: SectionId; path: (string | number)[] };

function idEntriesOf(cv: CvContentShape): IdEntry[] {
  const sections = [
    "experience",
    "education",
    "skills",
    "certifications",
    "impactStats",
    "highlights",
  ] as const;
  return sections.flatMap((section) =>
    cv[section].map((item, index) => ({ id: item.id, path: [section, index, "id"] })),
  );
}

function stringsOf(
  value: unknown,
  path: (string | number)[] = [],
): { text: string; path: (string | number)[] }[] {
  if (typeof value === "string") return [{ text: value, path }];
  if (Array.isArray(value))
    return value.flatMap((item, index) => stringsOf(item, [...path, index]));
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => stringsOf(item, [...path, key]));
  }
  return [];
}

/**
 * Single source of truth for the CV. Objects are strict, so an unknown key such as `phone`
 * is rejected wherever it appears.
 */
export const CvContentSchema = CvContentShape.superRefine((cv, ctx) => {
  const seen = new Set<string>();
  for (const { id, path } of idEntriesOf(cv)) {
    if (seen.has(id))
      ctx.addIssue({ code: "custom", path, message: `Duplicate section id: ${id}` });
    seen.add(id);
  }

  if (cv.impactStats.filter((stat) => stat.kind === "build-hours").length > 1) {
    ctx.addIssue({
      code: "custom",
      path: ["impactStats"],
      message: "At most one build-hours stat",
    });
  }

  const citable = new Set<string>(citableIdsOf(cv));
  cv.highlights.forEach((highlight, index) => {
    if (!citable.has(highlight.sectionId)) {
      ctx.addIssue({
        code: "custom",
        path: ["highlights", index, "sectionId"],
        message: `Unknown section id: ${highlight.sectionId}`,
      });
    }
  });

  for (const { text, path } of stringsOf(cv)) {
    if (PHONE_PATTERN.test(text)) {
      ctx.addIssue({ code: "custom", path, message: "Phone numbers must never be published" });
    }
  }
});

export type CvContent = z.infer<typeof CvContentSchema>;
/** Shape of the hand-written content before parsing (ids are plain strings). */
export type CvContentInput = z.input<typeof CvContentSchema>;

/** Ids of the sections a highlight can cite; the deep view renders exactly these as anchors. */
export function citableIdsOf(
  cv: Pick<CvContent, "experience" | "education" | "skills" | "certifications">,
): string[] {
  return [cv.experience, cv.education, cv.skills, cv.certifications].flat().map((item) => item.id);
}

/** Every id a citation or an anchor can point to. */
export function sectionIdsOf(cv: CvContent): ReadonlySet<SectionId> {
  return new Set(idEntriesOf(cv).map((entry) => entry.id));
}
