import { describe, expect, it } from "vitest";
import { citableIdsOf } from "../domain/citable-ids";
import { PHONE_PATTERN } from "../domain/cv-content.schema";
import { loadCv } from "../infrastructure/load-cv";
import { PROFILE_SECTION_ID, toCitationDocuments } from "./to-citation-documents";

const cv = loadCv();
const docs = toCitationDocuments(cv);
const byId = new Map(docs.map((doc) => [doc.sectionId, doc]));

describe("toCitationDocuments", () => {
  it("creates one document per citable item, plus the profile and the languages, without duplicates", () => {
    const ids = docs.map((doc) => doc.sectionId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of citableIdsOf(cv)) expect(ids).toContain(id);
    expect(ids).toContain(PROFILE_SECTION_ID);
    expect(ids).toContain("s4");
  });

  it("titles each document with its section id, so a citation maps back to an anchor", () => {
    for (const doc of docs) expect(doc.title).toBe(doc.sectionId);
  });

  it("labels a job with its short name when it has one, the company otherwise", () => {
    for (const [index, item] of cv.experience.entries()) {
      expect(byId.get(item.id)?.label).toBe(`§1.${index + 1} ${item.shortName ?? item.company}`);
    }
    // The chunk the model cites keeps the full company name.
    expect(byId.get("exp-ubix")?.chunks[0]).toContain("UBIX Now");
  });

  it("numbers labels like the deep view (§1 Experience, §2 Education, §3 Skills, §4 Languages)", () => {
    expect(byId.get("exp-ubix")?.label).toBe("§1.1 UBIX");
    expect(byId.get(cv.education[0]?.id ?? "")?.label).toMatch(/^§2\.1 /);
    expect(byId.get(cv.skills[0]?.id ?? "")?.label).toMatch(/^§3\.1 /);
    expect(byId.get("s4")?.label).toBe("§4 Languages");
  });

  it("states that the UTN degree was not completed", () => {
    expect(byId.get("edu-utn")?.chunks.join(" ")).toContain("not completed");
  });

  it("derives that no certifications are listed when there are none", () => {
    expect(cv.certifications).toHaveLength(0);
    expect(byId.get(PROFILE_SECTION_ID)?.chunks.join(" ")).toContain("No certifications");
  });

  it("never includes the email, the LinkedIn URL or a phone number", () => {
    const all = JSON.stringify(docs);
    expect(all).not.toContain(cv.contact.email);
    expect(all).not.toContain(cv.contact.linkedinUrl);
    expect(PHONE_PATTERN.test(all)).toBe(false);
  });

  it("returns identical JSON on every call (stable prefix for the prompt cache)", () => {
    expect(JSON.stringify(toCitationDocuments(cv))).toBe(JSON.stringify(docs));
  });

  it("gives every document at least one non-empty chunk", () => {
    for (const doc of docs) {
      expect(doc.chunks.length).toBeGreaterThan(0);
      for (const chunk of doc.chunks) expect(chunk.trim()).not.toBe("");
    }
  });
});
