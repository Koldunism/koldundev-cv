import { formatBuildStat } from "@/modules/build-insights/domain/build-hours";
import { getBuildHours } from "@/modules/build-insights/infrastructure/git-build-hours";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { DocMeta } from "./_components/doc-meta";
import { SummaryView } from "./_components/summary-view";

// The page must stay static: any dynamic API use fails `pnpm build` instead of silently
// turning the page into a per-request render.
export const dynamic = "error";

// Module-level work runs once at build time. Invalid CV content fails `pnpm build` (US-01).
// Only the CvView DTO is passed on to components, never the raw CvContent.
const view = toCvView(loadCv(), formatBuildStat(getBuildHours()));
const rev = new Date().toISOString().slice(0, 7).replace("-", ".");

export default function HomePage() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-bg-surface focus:px-4 focus:py-2 focus:font-mono focus:text-ui"
      >
        Skip to content
      </a>
      <main id="main" className="mx-auto w-full max-w-[1120px] px-5 pt-6 md:px-8 xl:px-16">
        <div className="max-w-[68ch]">
          <DocMeta rev={rev} availability={view.availability} />
          <SummaryView view={view} />
        </div>
      </main>
    </>
  );
}
