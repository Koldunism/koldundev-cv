import type { CvView } from "@/modules/profile/application/cv-view";

/**
 * Name, role and summary: shared by both views, so the only `h1` is always in the page. `#profile`
 * is the anchor of Ask citations to the profile (PROFILE_SECTION_ID).
 */
export function CvHeader({ view }: { view: CvView }) {
  return (
    <header id="profile" className="flex scroll-mt-6 flex-col gap-4">
      <h1 className="font-serif text-display-name break-words">{view.name}</h1>
      <p className="font-serif text-role italic text-text-secondary">{view.role}</p>
      {/* Reading width is capped here, not on the whole column (DESIGN.md §2: lead max 62ch). */}
      <p className="max-w-[62ch] font-serif text-lead">{view.summary}</p>
    </header>
  );
}
