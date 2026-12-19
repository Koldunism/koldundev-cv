import { describe, expect, it } from "vitest";
import { CvContentSchema, PHONE_PATTERN, sectionIdsOf } from "./cv-content.schema";

// Placeholder content: real CV facts live only in src/modules/profile/content/cv.ts (T03).
function experienceItem() {
  return {
    id: "exp-ubix",
    company: "Acme",
    title: "Engineer",
    start: "2021-03",
    end: null as string | null,
    location: "Remote",
    bullets: ["Shipped the billing module."],
    tech: ["TypeScript"],
  };
}

function educationItem() {
  return {
    id: "edu-utn",
    institution: "Example University",
    degree: "Systems Engineering",
    status: "not-completed",
    start: "2012-03",
    end: null,
  };
}

function highlightItem() {
  return { id: "hl-billing", text: "Rebuilt billing.", sectionId: "exp-ubix" };
}

function validCv() {
  return {
    name: "Ada Example",
    role: "Software Engineer",
    summary: "Builds reliable web products.",
    documentId: "ADA-CV",
    location: { city: "Madrid", timezone: "Europe/Madrid" },
    contact: {
      email: "ada@example.com",
      linkedinUrl: "https://www.linkedin.com/in/ada-example",
    },
    experience: [experienceItem()],
    education: [educationItem()],
    skills: [{ id: "skills-backend", group: "Backend", items: ["Node.js"] }],
    languages: [{ name: "English", level: "C1" }],
    certifications: [],
    impactStats: [
      { kind: "static", id: "stat-years", figure: "7+", caption: "years shipping software" },
      { kind: "static", id: "stat-products", figure: "12", caption: "products in production" },
      { kind: "static", id: "stat-teams", figure: "4", caption: "teams led" },
      { kind: "build-hours", id: "stat-build-hours" },
    ],
    highlights: [
      highlightItem(),
      { id: "hl-degree", text: "Systems background.", sectionId: "edu-utn" },
      { id: "hl-backend", text: "Backend depth.", sectionId: "skills-backend" },
    ],
    availability: "Open to remote roles.",
  };
}

type Cv = ReturnType<typeof validCv>;

function issuesOf(input: unknown) {
  const result = CvContentSchema.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}

function withChange(change: (cv: Cv) => void): Cv {
  const cv = validCv();
  change(cv);
  return cv;
}

describe("CvContentSchema", () => {
  it("accepts minimal valid content and exposes every section id", () => {
    const result = CvContentSchema.safeParse(validCv());

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect([...sectionIdsOf(result.data)].sort()).toEqual(
      [
        "edu-utn",
        "exp-ubix",
        "hl-backend",
        "hl-billing",
        "hl-degree",
        "skills-backend",
        "stat-build-hours",
        "stat-products",
        "stat-teams",
        "stat-years",
      ].sort(),
    );
  });

  it("accepts a closed date range (end set) as well as an ongoing one", () => {
    const closed = withChange(
      (cv) => (cv.experience = [{ ...experienceItem(), start: "2020-01", end: "2021-06" }]),
    );

    expect(issuesOf(closed)).toEqual([]);
    expect(
      issuesOf(withChange((cv) => (cv.experience = [{ ...experienceItem(), end: null }]))),
    ).toEqual([]);
  });

  it.each([
    ["Europe/Madrid", true],
    ["America/Argentina/Buenos_Aires", true],
    ["UTC", true],
    ["Mars/Olympus", false],
    ["UTC+1", false],
    ["", false],
  ])("timezone %s is valid: %s", (timezone, valid) => {
    const issues = issuesOf(withChange((cv) => (cv.location = { city: "Madrid", timezone })));

    expect(issues.some((i) => i.path === "location.timezone")).toBe(!valid);
  });

  it("rejects a missing document id or city with the exact path", () => {
    const { documentId: _documentId, ...withoutId } = validCv();
    const noCity = withChange((cv) => (cv.location = { city: "", timezone: "Europe/Madrid" }));

    expect(issuesOf(withoutId).map((i) => i.path)).toContain("documentId");
    expect(issuesOf(noCity).map((i) => i.path)).toContain("location.city");
  });

  it("rejects an empty experience list with the exact path", () => {
    const issues = issuesOf(withChange((cv) => (cv.experience = [])));

    expect(issues.map((i) => i.path)).toContain("experience");
  });

  it("rejects a missing role with the exact path", () => {
    const { role: _role, ...withoutRole } = validCv();

    expect(issuesOf(withoutRole).map((i) => i.path)).toContain("role");
  });

  it("rejects duplicate ids across sections", () => {
    const issues = issuesOf(
      withChange((cv) => (cv.education = [{ ...educationItem(), id: "exp-ubix" }])),
    );

    expect(issues.map((i) => i.message)).toContain("Duplicate section id: exp-ubix");
  });

  it("rejects ids that are not kebab-case", () => {
    const issues = issuesOf(
      withChange((cv) => (cv.experience = [{ ...experienceItem(), id: "Exp_Ubix" }])),
    );

    expect(issues.map((i) => i.path)).toContain("experience.0.id");
  });

  it("rejects HTML in any text field", () => {
    const issues = issuesOf(withChange((cv) => (cv.summary = "Hi <script>alert(1)</script>")));

    expect(issues.map((i) => i.path)).toContain("summary");
  });

  it("rejects a phone number hidden in a bullet", () => {
    const issues = issuesOf(
      withChange(
        (cv) =>
          (cv.experience = [{ ...experienceItem(), bullets: ["Call me at +34 600 000 000"] }]),
      ),
    );

    expect(issues).toContainEqual({
      path: "experience.0.bullets.0",
      message: "Phone numbers must never be published",
    });
  });

  it("rejects a phone key anywhere in the content", () => {
    const cv = validCv();
    const issues = issuesOf({ ...cv, contact: { ...cv.contact, phone: "600000000" } });

    expect(issues.map((i) => i.path)).toContain("contact");
  });

  it("rejects a phone key at the root and inside an experience item", () => {
    const cv = validCv();

    expect(issuesOf({ ...cv, phone: "600000000" }).length).toBeGreaterThan(0);
    expect(
      issuesOf({ ...cv, experience: [{ ...experienceItem(), phone: "600000000" }] }).map(
        (i) => i.path,
      ),
    ).toContain("experience.0");
  });

  describe("PHONE_PATTERN", () => {
    it.each([
      "600000000",
      "600.000.000",
      "600 000 000",
      "+34 600 000 000",
      "(+34) 600-000-000",
      "600 00 00 00",
    ])("matches %s", (value) => {
      expect(PHONE_PATTERN.test(value)).toBe(true);
    });

    it.each([
      "2024-06",
      "2024-06-15",
      "2020-2023",
      "Mar 2020 – Dec 2023",
      "7+ years",
      "10,000+ users",
      "v16.5.3",
      "Next.js 16",
    ])("does not match %s", (value) => {
      expect(PHONE_PATTERN.test(value)).toBe(false);
    });
  });

  it("rejects a highlight that points to a non-existent section", () => {
    const issues = issuesOf(
      withChange((cv) => (cv.highlights[0] = { ...highlightItem(), sectionId: "exp-missing" })),
    );

    expect(issues).toContainEqual({
      path: "highlights.0.sectionId",
      message: "Unknown section id: exp-missing",
    });
  });

  it("requires exactly 4 impact stats and 3 highlights", () => {
    expect(issuesOf(withChange((cv) => cv.impactStats.pop())).map((i) => i.path)).toContain(
      "impactStats",
    );
    expect(issuesOf(withChange((cv) => cv.highlights.pop())).map((i) => i.path)).toContain(
      "highlights",
    );
  });

  it("allows at most one build-hours stat (the figure is never typed by hand)", () => {
    const issues = issuesOf(
      withChange((cv) => (cv.impactStats[0] = { kind: "build-hours", id: "stat-build-hours-2" })),
    );

    expect(issues.map((i) => i.path)).toContain("impactStats");
  });

  it("rejects a static stat figure longer than 4 characters", () => {
    const issues = issuesOf(
      withChange((cv) => {
        cv.impactStats[0] = { kind: "static", id: "stat-years", figure: "10000", caption: "x" };
      }),
    );

    expect(issues.map((i) => i.path)).toContain("impactStats.0.figure");
  });

  it("rejects an end date before the start date", () => {
    const issues = issuesOf(
      withChange((cv) => {
        cv.experience = [{ ...experienceItem(), end: "2020-01" }];
      }),
    );

    expect(issues.map((i) => i.path)).toContain("experience.0.end");
  });

  it("only accepts an https LinkedIn profile URL", () => {
    for (const linkedinUrl of ["http://www.linkedin.com/in/ada", "https://evil.example/in/ada"]) {
      const issues = issuesOf(withChange((cv) => (cv.contact.linkedinUrl = linkedinUrl)));

      expect(issues.map((i) => i.path)).toContain("contact.linkedinUrl");
    }
  });
});
