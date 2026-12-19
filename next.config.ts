import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/shared/http/security-headers";

const nextConfig: NextConfig = {
  experimental: {
    // Hash-based integrity of the bundles keeps the CSP strict while the pages stay static.
    sri: { algorithm: "sha256" },
  },
  async headers() {
    const base = {
      posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      isDev: process.env.NODE_ENV === "development",
    };
    return [
      // Every page: inline scripts are allowed by hash (see scripts/apply-csp-hashes.ts).
      { source: "/((?!e2e-boom).*)", headers: buildSecurityHeaders(base) },
      // The test-only dynamic route exists (and relaxes scripts) only when the E2E runner asks.
      ...(process.env.E2E === "1"
        ? [
            {
              source: "/e2e-boom",
              headers: buildSecurityHeaders({ ...base, allowInlineScripts: true }),
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
