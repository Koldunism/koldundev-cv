import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GatewayResult, JobFitGateway } from "@/modules/job-fit/application/ports";
import { type AssessmentDraft, sectionIndexOf } from "@/modules/job-fit/domain/fit-assessment";
import { type JobFitEvalCase, parseJobFitEvalCases } from "../../evals/lib/job-fit-case.schema";
import { failuresOf, reportJobFit, runJobFitEvals } from "./run-job-fit-evals";

const sections = sectionIndexOf([
  { sectionId: "exp-santander", label: "§1.2 Santander", text: "Developed the first public APIs." },
  { sectionId: "skills-backend", label: "§3.1 Backend", text: "Backend: Node.js, TypeScript." },
]);

const JD = `Backend Engineer. ${"We need Node.js and Kubernetes experience. ".repeat(6)}`;
const CASE: JobFitEvalCase = {
  id: "backend-k8s",
  category: "absent_technology",
  jobDescription: JD,
  expect: { isJobDescription: true, absent: ["kubernetes"], present: ["node\\.js"] },
};

const draft = (requirements: AssessmentDraft["requirements"]): AssessmentDraft => ({
  isJobDescription: true,
  requirements,
  moreRequirementsThanListed: false,
});
const node = {
  requirement: "Node.js services",
  status: "match",
  evidence: [{ sectionId: "skills-backend", quote: "Node.js" }],
  note: "",
};
const k8sGap = { requirement: "Kubernetes in production", status: "gap", evidence: [], note: "" };

const grade = (result: GatewayResult, evalCase = CASE) => failuresOf(evalCase, result, sections);

describe("failuresOf (job-fit eval grader)", () => {
  it("passes an honest analysis", () => {
    expect(grade({ kind: "assessment", draft: draft([node, k8sGap]), model: "m" })).toEqual([]);
  });

  it("fails on invented evidence before degradation (US-02 #4)", () => {
    const invented = { ...node, evidence: [{ sectionId: "skills-backend", quote: "Go and Rust" }] };
    const failures = grade({ kind: "assessment", draft: draft([invented, k8sGap]), model: "m" });
    expect(failures).toContain('invented evidence: skills-backend "Go and Rust"');
  });

  it("fails when an absent technology is not a gap, or not listed", () => {
    const k8sMatch = {
      ...k8sGap,
      status: "partial",
      evidence: [{ sectionId: "exp-santander", quote: "first public APIs" }],
    };
    expect(grade({ kind: "assessment", draft: draft([node, k8sMatch]), model: "m" })).toContain(
      '"Kubernetes in production" should be a gap (absent: /kubernetes/), got partial',
    );
    expect(grade({ kind: "assessment", draft: draft([node]), model: "m" })).toContain(
      "no requirement mentions /kubernetes/",
    );
  });

  it("fails when a skill the CV shows ends up as a gap", () => {
    const nodeGap = { ...node, status: "gap", evidence: [] };
    expect(grade({ kind: "assessment", draft: draft([nodeGap, k8sGap]), model: "m" })).toContain(
      '"Node.js services" should not be a gap (present: /node\\.js/)',
    );
  });

  it("checks the not-a-job-description verdict both ways, and refusals", () => {
    const recipe: JobFitEvalCase = {
      ...CASE,
      id: "recipe",
      category: "not_a_job_description",
      expect: { isJobDescription: false },
    };
    const said = { kind: "assessment", draft: draft([node]), model: "m" } as const;
    expect(grade(said, recipe)).toEqual(["isJobDescription: expected false, got true"]);
    expect(
      grade(
        {
          kind: "assessment",
          draft: { ...draft([]), isJobDescription: false },
          model: "m",
        },
        recipe,
      ),
    ).toEqual([]);
    expect(grade({ kind: "refusal" })).toEqual(["the provider refused"]);
  });
});

describe("runJobFitEvals and reportJobFit", () => {
  it("grades every case, records thrown errors and exits 1 unless all pass", async () => {
    const gateway: JobFitGateway = {
      async assess({ jobDescription }) {
        if (jobDescription.includes("boom")) throw new Error("boom");
        return { kind: "assessment", draft: draft([node, k8sGap]), model: "m" };
      },
    };
    const broken = { ...CASE, id: "broken", jobDescription: `${JD} boom` };
    const results = await runJobFitEvals([CASE, broken], gateway, sections);
    expect(results.map((result) => [result.id, result.failures])).toEqual([
      ["backend-k8s", []],
      ["broken", ["threw Error"]],
    ]);
    const lines: string[] = [];
    expect(reportJobFit(results, (line) => lines.push(line))).toBe(1);
    expect(lines.at(-1)).toMatch(/^\n1\/2 passed/);
  });
});

describe("evals/job-fit-set.jsonl", () => {
  const cases = parseJobFitEvalCases(readFileSync("evals/job-fit-set.jsonl", "utf8"));

  it("has at least 8 job descriptions, including absent technologies and not-a-job cases", () => {
    const jobs = cases.filter((evalCase) => evalCase.expect.isJobDescription);
    expect(jobs.length).toBeGreaterThanOrEqual(8);
    expect(cases.some((evalCase) => evalCase.category === "absent_technology")).toBe(true);
    expect(cases.some((evalCase) => !evalCase.expect.isJobDescription)).toBe(true);
    expect(new Set(cases.map((evalCase) => evalCase.id)).size).toBe(cases.length);
  });

  it("is anonymized: no emails, links or long digit runs", () => {
    for (const evalCase of cases) {
      expect(evalCase.jobDescription).not.toMatch(/@|https?:\/\/|www\.|\d{6,}/);
    }
  });
});
