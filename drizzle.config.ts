import { defineConfig } from "drizzle-kit";

// Locally the URL comes from .env.local; in CI (deploy job) it is the DIRECT_URL secret.
if (!process.env.DIRECT_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // No local file: drizzle-kit reports the missing URL itself.
  }
}

/** Migrations always go through the direct (unpooled) connection. */
export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/modules/*/infrastructure/schema.ts"],
  out: "./drizzle",
  dbCredentials: { url: process.env.DIRECT_URL ?? "" },
  strict: true,
  verbose: true,
});
