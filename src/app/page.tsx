import { loadCv } from "@/modules/profile/infrastructure/load-cv";

// Module-level parse: invalid CV content fails `pnpm build` (US-01). The full view arrives in E01-US02.
const cv = loadCv();

export default function HomePage() {
  return (
    <main>
      <h1>{cv.name}</h1>
    </main>
  );
}
