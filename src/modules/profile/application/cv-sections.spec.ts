import { describe, expect, it } from "vitest";
import { CvContentSchema } from "../domain/cv-content.schema";
import { loadCv } from "../infrastructure/load-cv";
import { type CvSectionKey, cvSectionsOf } from "./cv-sections";
import { toCitationDocuments } from "./to-citation-documents";

const cv = loadCv();
// Through the schema, as the real content goes: the id must be a valid SectionId.
const withCertification = CvContentSchema.parse({
  ...cv,
  certifications: [
    { id: "cert-example", name: "Example Certificate", issuer: "Example Issuer", date: "2025-03" },
  ],
});

describe("cvSectionsOf", () => {
  it("numbers the deep view's sections §1..§4 and anchors them at s1..s4", () => {
    expect(cvSectionsOf({ ...cv, certifications: [] })).toEqual([
      { key: "experience", title: "Experience", number: 1, anchor: "s1" },
      { key: "education", title: "Education", number: 2, anchor: "s2" },
      { key: "skills", title: "Skills", number: 3, anchor: "s3" },
      { key: "languages", title: "Languages", number: 4, anchor: "s4" },
    ]);
  });

  it("adds Certifications as §5 only when there are any", () => {
    expect(cvSectionsOf(withCertification).at(-1)).toEqual({
      key: "certifications",
      title: "Certifications",
      number: 5,
      anchor: "s5",
    });
  });
});

describe("citation labels follow the section numbers", () => {
  for (const [name, content] of [
    ["the CV", cv],
    ["a CV with a certification", withCertification],
  ] as const) {
    it(`numbers every chip like the heading of its section (${name})`, () => {
      const numberOf = new Map(cvSectionsOf(content).map((s) => [s.key, s.number]));
      const itemsOf: Partial<Record<CvSectionKey, string[]>> = {
        experience: content.experience.map((item) => item.id),
        education: content.education.map((item) => item.id),
        skills: content.skills.map((group) => group.id),
        certifications: content.certifications.map((item) => item.id),
      };
      const documents = new Map(toCitationDocuments(content).map((doc) => [doc.sectionId, doc]));

      for (const section of cvSectionsOf(content)) {
        (itemsOf[section.key] ?? []).forEach((id, index) => {
          expect(documents.get(id)?.label).toMatch(
            new RegExp(`^§${numberOf.get(section.key)}\\.${index + 1} `),
          );
        });
      }
      const languages = cvSectionsOf(content).find((s) => s.key === "languages");
      expect(documents.get(languages?.anchor ?? "")?.label).toBe(`§${languages?.number} Languages`);
    });
  }
});
