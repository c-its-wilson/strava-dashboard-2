import { defineConfig, devices } from "@playwright/test";

// E2E runs against a production build served under a sub-path, exactly like
// a GitHub Pages project site (https://<user>.github.io/<repo>/).
const BASE_PATH = "/training-log/";
const PORT = 4174;
const OUT_DIR = ".e2e-dist";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}${BASE_PATH}`,
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  // A separate build with its own mock training data, so e2e never touches (or
  // depends on) your real data in public/data or dist/.
  webServer: {
    command: `npx vite build --outDir ${OUT_DIR} --emptyOutDir && node scripts/sync.ts --out ${OUT_DIR}/data/training-data.json && npx vite preview --outDir ${OUT_DIR} --port ${PORT} --strictPort --bypass-lock`,
    env: { BASE_PATH },
    url: `http://localhost:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
