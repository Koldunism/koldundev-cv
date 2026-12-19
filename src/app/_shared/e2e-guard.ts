/** Test-only routes exist only when the E2E runner sets `E2E=1`; production answers 404. */
export function e2eRoutesEnabled(env: Record<string, string | undefined>): boolean {
  return env.E2E === "1";
}
