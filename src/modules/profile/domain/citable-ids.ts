/**
 * Kept apart from the schema on purpose: the view DTO (also reachable from client components)
 * needs it, and importing the schema module would ship Zod to the browser.
 */
type Identified = { id: string };

export function citableIdsOf(cv: {
  experience: readonly Identified[];
  education: readonly Identified[];
  skills: readonly Identified[];
  certifications: readonly Identified[];
}): string[] {
  return [cv.experience, cv.education, cv.skills, cv.certifications].flat().map((item) => item.id);
}
