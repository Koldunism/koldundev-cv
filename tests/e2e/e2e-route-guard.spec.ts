import { type ChildProcess, spawn } from "node:child_process";
import { expect, test } from "@playwright/test";

// A production server started WITHOUT E2E=1 must not serve the test-only route. This test starts
// its own server on a private port (the Playwright one runs with E2E=1) from the same build.
const PORT = 3517;

async function waitUntilUp(url: string) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`server did not start at ${url}`);
}

test.describe("test-only route in production", () => {
  let server: ChildProcess;

  test.beforeAll(async ({ browserName: _browserName }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one server is enough");
    const { E2E: _removed, ...env } = process.env;
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
      {
        env: { ...env, NODE_ENV: "production" },
        stdio: "ignore",
      },
    );
    await waitUntilUp(`http://localhost:${PORT}/`);
  });

  test.afterAll(() => {
    server?.kill();
  });

  test("/e2e-boom answers 404 when E2E is not set", async () => {
    const response = await fetch(`http://localhost:${PORT}/e2e-boom`);

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("Something broke");
  });
});
