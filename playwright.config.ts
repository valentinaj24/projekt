import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e/tests",
  reporter: process.env.E2E_OZNAKA ? [["list"], ["./e2e/porocilo.ts"]] : "list",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:3100",
    locale: "sl-SI",
    timezoneId: "Europe/Ljubljana",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    trace: "off",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
