import { notFound } from "next/navigation";
import { e2eRoutesEnabled } from "../(cv)/_lib/e2e-guard";
import { Boom } from "./boom";

// Read per request: a production server without `E2E=1` must answer 404.
export const dynamic = "force-dynamic";

export default function E2eBoomPage() {
  if (!e2eRoutesEnabled(process.env)) notFound();
  return <Boom />;
}
