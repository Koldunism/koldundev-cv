/**
 * E2E mode (test-only routes, scripted doubles instead of the paid LLM and the database) exists
 * only when the Playwright runner sets `E2E=1`, and never in a Vercel production deployment:
 * a leaked variable there must not switch off the rate limit or the question log.
 */
export function e2eModeEnabled(env: Record<string, string | undefined>): boolean {
  return env.E2E === "1" && env.VERCEL_ENV !== "production";
}
