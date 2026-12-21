import type { Metadata } from "next";
import { loadBuildInsights } from "@/modules/build-insights/infrastructure/load-build-insights";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { BuildInsights } from "./_components/build-insights";

// Generated at build time from git and the CI artifact; any dynamic API fails the build.
export const dynamic = "error";

export const metadata: Metadata = {
  title: "How this was built",
  description:
    "The process behind this CV: seven phases, the document each one left on GitHub, the working days and the CI metrics of the current deploy.",
};

// No AskDock here: Ask only answers about the CV, never about this page (owner, 2026-12-21).
const view = loadBuildInsights();
const { documentId } = toCvView(loadCv(), null);

export default function HowThisWasBuiltPage() {
  return <BuildInsights view={view} documentId={documentId} />;
}
