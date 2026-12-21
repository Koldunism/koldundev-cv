import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  INTERNATIONAL_TRANSFERS,
  PROCESSORS,
  QUESTION_RETENTION_DAYS,
} from "@/modules/privacy/domain/privacy-policy";
import PrivacyPage from "./page";

const html = renderToStaticMarkup(createElement(PrivacyPage));
const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("/privacy notice", () => {
  it("has the four sections in order, under a single h1", () => {
    const headings = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1]);
    expect(headings).toEqual([
      "§1 What is collected",
      "§2 Why",
      "§3 Retention",
      "§4 Contact to delete",
    ]);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("states the retention from the domain constant, not a hand-typed number", () => {
    expect(text).toContain(`kept up to ${QUESTION_RETENTION_DAYS} days`);
  });

  it("covers the minimum content: no cookies, no IP, job descriptions, providers", () => {
    expect(text).toContain("No cookies are set");
    expect(text).toMatch(/salted hash that changes every day/);
    expect(text).toMatch(/Job descriptions you paste into Job Fit are never stored/);
    for (const processor of PROCESSORS) expect(text).toContain(processor.name);
  });

  it("states where the database is hosted (publish checklist item 4)", () => {
    expect(text).toContain("Neon (US)");
    expect(text).toContain("AWS us-east-1, N. Virginia");
  });

  it("states which providers process data in the US and the transfer safeguard (checklist item 4)", () => {
    expect(text).toContain(INTERNATIONAL_TRANSFERS);
    expect(INTERNATIONAL_TRANSFERS).toContain("Vercel, Neon and Anthropic");
    expect(INTERNATIONAL_TRANSFERS).toContain("EU Standard Contractual Clauses");
  });

  it("never writes the address or the phone in the HTML (the email is assembled in the browser)", () => {
    expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    expect(html).not.toMatch(/\+?\d(?:[\s.\-()]*\d){8,}/);
  });
});
