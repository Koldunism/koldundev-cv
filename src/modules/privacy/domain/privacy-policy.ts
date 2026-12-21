/**
 * What the site does with visitor data: the single source of the privacy notice. The notice, the
 * footer line and the tests read these values; the question log (E03-US04) and the analytics
 * config must stay in line with them (a spec compares them).
 */

/** Questions asked to "Ask this document" are hard-deleted after this many days. */
export const QUESTION_RETENTION_DAYS = 90;

/** The site sets no cookies and writes nothing to local/session storage. */
export const USES_COOKIES = false;

export const PROCESSORS = [
  { name: "Vercel", purpose: "hosting and delivery of the site" },
  {
    name: "Neon (US)",
    purpose:
      "database for the question log and the rate limit, hosted in AWS us-east-1, N. Virginia",
  },
  { name: "Anthropic", purpose: "generating the answers (question text and the CV, nothing else)" },
  { name: "PostHog (EU)", purpose: "anonymous usage analytics" },
] as const;

/**
 * Transfers outside the EU and their safeguard (GDPR Art. 13(1)(f)). Only the SCCs are claimed:
 * each provider's public DPA includes them; DPF certification was not verified on the official
 * list for all three. PostHog is absent because the project is on its EU cloud.
 */
export const INTERNATIONAL_TRANSFERS =
  "Vercel, Neon and Anthropic process data in the United States. These transfers are covered " +
  "by the EU Standard Contractual Clauses in each provider’s data processing agreement.";

/** Exact footer sentence required by E05-US02; the link text "Privacy notice" follows it. */
export const PRIVACY_FOOTER_TEXT =
  `Privacy: ${USES_COOKIES ? "cookies in use" : "no cookies"}. Anonymous usage analytics. ` +
  `Questions asked to 'Ask this document' are kept up to ${QUESTION_RETENTION_DAYS} days; ` +
  "job descriptions are never stored.";

export const PRIVACY_LINK_TEXT = "Privacy notice";
