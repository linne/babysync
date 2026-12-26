import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const baseURL = "http://127.0.0.1:4176";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 35000,
  reporter: "list",
  use: {
    baseURL,
    channel: existsSync("/Applications/Google Chrome.app")
      ? "chrome"
      : undefined,
    screenshot: "only-on-failure",
    timezoneId: "America/Chicago",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1320, height: 900 } } },
    {
      name: "phone",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "node --import tsx scripts/demo.ts",
    url: baseURL + "/health",
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
    env: { DEMO_PORT: "4176" },
  },
});
