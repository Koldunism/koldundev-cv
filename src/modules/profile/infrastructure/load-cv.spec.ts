import { describe, expect, it } from "vitest";
import { PHONE_PATTERN } from "../domain/cv-content.schema";
import { loadCv } from "./load-cv";

/** Facts from the old PDF CV that the owner corrected: they must never come back. */
const FORBIDDEN_TEXT = [
  "Resume 2026",
  "AWS Certified",
  "Cloud Practitioner",
  "B.T. in Software Programming",
  "6+ years",
];

type Entry = { path: string; key: string | null; value: unknown };

function walk(value: unknown, path = "", key: string | null = null): Entry[] {
  const here: Entry = { path, key, value };
  if (Array.isArray(value)) {
    return [here, ...value.flatMap((item, index) => walk(item, `${path}.${index}`, null))];
  }
  if (value !== null && typeof value === "object") {
    return [
      here,
      ...Object.entries(value).flatMap(([childKey, item]) =>
        walk(item, `${path}.${childKey}`, childKey),
      ),
    ];
  }
  return [here];
}

describe("loadCv", () => {
  it("parses the real content without throwing", () => {
    expect(() => loadCv()).not.toThrow();
  });

  it("is deterministic (same content, same serialized object)", () => {
    expect(JSON.stringify(loadCv(), null, 2)).toMatchSnapshot();
  });

  it("never exposes a phone number or a corrected fact anywhere", () => {
    const entries = walk(loadCv());

    expect(entries.filter((e) => e.key?.toLowerCase() === "phone")).toEqual([]);
    const strings = entries.filter(
      (e): e is Entry & { value: string } => typeof e.value === "string",
    );
    expect(strings.filter((e) => PHONE_PATTERN.test(e.value)).map((e) => e.path)).toEqual([]);
    for (const text of FORBIDDEN_TEXT) {
      expect(strings.filter((e) => e.value.includes(text)).map((e) => e.path)).toEqual([]);
    }
  });

  it("keeps the confirmed facts: UTN not completed, English C1, Master in progress", () => {
    const cv = loadCv();

    expect(cv.education.find((e) => e.id === "edu-utn")?.status).toBe("not-completed");
    expect(cv.education.find((e) => e.id === "edu-master-ai")?.status).toBe("in-progress");
    expect(cv.languages).toContainEqual({ name: "English", level: "C1" });
    expect(cv.certifications).toEqual([]);
  });

  it("leaves the build-hours figure to the build (never typed by hand)", () => {
    expect(loadCv().impactStats).toContainEqual({ kind: "build-hours", id: "stat-build" });
  });
});
