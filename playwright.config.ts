import { defineConfig } from "@playwright/test";

// Screenshot capture for docs/user-guide. Serves a production build so the
// Next.js dev overlay never appears. Uses the system Chrome (no browser download).
export default defineConfig({
  testDir: "docs/user-guide/capture",
  testMatch: "capture.spec.ts",
  workers: 1,
  timeout: 60_000,
  reporter: "list",
  webServer: {
    command: "npx next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  use: { baseURL: "http://localhost:3100", channel: "chrome" },
});
