import { formatBuildStat } from "@/modules/build-insights/domain/build-hours";
import { loadBuildHistory } from "@/modules/build-insights/infrastructure/load-build-insights";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { AskDock } from "./_components/ask/ask-dock";
import { CvHeader } from "./_components/cv-header";
import { DeepView } from "./_components/deep-view";
import { DocFooter } from "./_components/doc-footer";
import { DocMeta } from "./_components/doc-meta";
import { JobFitDrawer } from "./_components/job-fit/job-fit-drawer";
import { PrimaryCtas } from "./_components/primary-ctas";
import { SummaryView } from "./_components/summary-view";
import { ViewToggle } from "./_components/view-toggle";

// The page must stay static: any dynamic API use fails `pnpm build` instead of silently
// turning the page into a per-request render.
export const dynamic = "error";

// Module-level work runs once at build time. Invalid CV content fails `pnpm build` (US-01).
// Only the CvView DTO is passed on to components, never the raw CvContent.
const view = toCvView(loadCv(), formatBuildStat(loadBuildHistory()));
const rev = new Date().toISOString().slice(0, 7).replace("-", ".");

export default function HomePage() {
  return (
    <>
      <a
        data-print="hide"
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-bg-surface focus:px-4 focus:py-2 focus:font-mono focus:text-ui"
      >
        Skip to content
      </a>
      <main id="main" className="mx-auto w-full max-w-[1120px] px-5 pt-6 md:px-8 xl:px-16">
        <DocMeta
          rev={rev}
          availability={view.availability}
          documentId={view.documentId}
          city={view.city}
        />
        <article className="flex flex-col gap-12 py-12 md:py-16 xl:gap-16">
          <CvHeader view={view} />
          {/* Both views are in the static HTML; ViewToggle only decides which one shows. Without
              JavaScript both stay visible (see globals.css). */}
          <ViewToggle
            anchors={view.anchors}
            summary={<SummaryView view={view} />}
            deep={<DeepView view={view} />}
          />
          <PrimaryCtas view={view} />
        </article>
      </main>
      <DocFooter view={view} rev={rev} />
      <AskDock />
      <JobFitDrawer emailParts={view.emailParts} />
    </>
  );
}
