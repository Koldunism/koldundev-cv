import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["list"]] : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } },
    },
  ],
  webServer: {
    command: "node tests/e2e/build-with-metrics.mjs && pnpm start",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    // Enables the test-only /e2e-boom route (404 in any other environment).
    // E2E=1 also swaps Ask's paid LLM and database for scripted doubles (the real /api/ask route
    // still runs). SITE_URL is the only origin /api/ask accepts.
    env: {
      E2E: "1",
      SITE_URL: baseURL,
      // Inlined at build time. Not a real project: the browser never reaches PostHog in tests.
      NEXT_PUBLIC_POSTHOG_KEY: "phc_e2e_not_a_real_project_key",
      NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com",
      // Headless Chrome looks like a bot to PostHog, which would drop every event.
      NEXT_PUBLIC_ANALYTICS_ALLOW_BOTS: "1",
    },
    timeout: 180_000,
  },
});
