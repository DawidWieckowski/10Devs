import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
if (existsSync(".env.e2e")) process.loadEnvFile(".env.e2e");
// Astro's documented preview default; E2E_PORT permits an explicit local override.
const port = Number(process.env.E2E_PORT ?? 4321);
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      testMatch: /.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
    },
  ],
  webServer: {
    command: `npm run build && node tests/e2e/prepare-preview.mjs && npm run preview -- --host localhost --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { ASTRO_PREVIEW_BACKGROUND: "1" },
  },
});
