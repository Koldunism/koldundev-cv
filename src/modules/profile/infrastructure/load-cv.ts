import { cv } from "../content/cv";
import { type CvContent, CvContentSchema } from "../domain/cv-content.schema";

/**
 * Parses the CV content with the schema. Called at module level by the page, so invalid
 * content fails `pnpm build` and never reaches production.
 */
export function loadCv(): CvContent {
  return CvContentSchema.parse(cv);
}
