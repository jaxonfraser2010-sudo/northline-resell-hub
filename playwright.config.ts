import { defineConfig } from "@playwright/test";

/**
 * Runs against a real production build with its own database.
 * Set E2E_DATABASE_URL to an empty PostgreSQL database whose name ends in _e2e.
 */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 3,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    locale: "en-CA",
    // Set PLAYWRIGHT_CHROMIUM to use a browser that is already installed.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined },
  },
  projects: [
    { name: "storefront", testMatch: /(store|access)\.spec\.ts/, fullyParallel: true },
    // Changes settings, stock and orders, so it runs alone after everything above.
    { name: "journey", testMatch: /journey\.spec\.ts/, dependencies: ["storefront"] },
  ],
  webServer: {
    command: "npx tsx tests/e2e/server.ts",
    url: "http://localhost:3100/api/health",
    timeout: 180_000,
    reuseExistingServer: Boolean(process.env.E2E_REUSE),
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
  },
});
