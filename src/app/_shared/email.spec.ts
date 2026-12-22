import { describe, expect, it } from "vitest";
import { assembleEmail, mailtoHref, obfuscatedEmail } from "./email";

const parts = { user: "ada", domain: "example.com" };

describe("email helpers", () => {
  it("assembles the address from its parts", () => {
    expect(assembleEmail(parts)).toBe("ada@example.com");
  });

  it("obfuscates it without an @ or a dotted domain", () => {
    expect(obfuscatedEmail(parts)).toBe("ada [at] example [dot] com");
    expect(obfuscatedEmail({ user: "a", domain: "mail.example.co.uk" })).toBe(
      "a [at] mail [dot] example [dot] co [dot] uk",
    );
    expect(obfuscatedEmail(parts)).not.toMatch(/[@.]/);
  });

  it("builds a mailto with the exact encoded subject", () => {
    expect(mailtoHref(parts)).toBe(
      "mailto:ada@example.com?subject=Your%20CV%20%E2%80%94%20let%27s%20talk",
    );
  });

  it("takes another subject, and nothing else (Job Fit never mails the job description)", () => {
    expect(mailtoHref(parts, "About your fit for a role")).toBe(
      "mailto:ada@example.com?subject=About%20your%20fit%20for%20a%20role",
    );
  });
});
