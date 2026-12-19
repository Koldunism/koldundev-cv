import { formatBuildStat } from "@/modules/build-insights/domain/build-hours";
import { getBuildHours } from "@/modules/build-insights/infrastructure/git-build-hours";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { CvHeader } from "./_components/cv-header";
import { DeepView } from "./_components/deep-view";
import { DocMeta } from "./_components/doc-meta";
import { PrimaryCtas } from "./_components/primary-ctas";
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
        <DocMeta rev={rev} availability={view.availability} />
        <article className="flex flex-col gap-12 py-12 md:py-16 xl:gap-16">
          <CvHeader view={view} />
          {/* Both views are in the static HTML. The deep panel is marked inactive until the
              visitor asks for it; without JavaScript both stay visible (see globals.css). */}
          <div data-view-panel="summary">
            <SummaryView view={view} />
          </div>
          <div data-view-panel="deep" data-inactive="">
            <DeepView view={view} />
          </div>
          <PrimaryCtas view={view} />
        </article>
      </main>
    </>
  );
}
