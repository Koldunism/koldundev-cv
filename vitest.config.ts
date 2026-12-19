import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts", "scripts/**/*.spec.ts"],
    coverage: { provider: "v8", include: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"] },
  },
});
