import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8471",
    channel: process.env.REWEAR_BROWSER_CHANNEL || undefined,
    viewport: { width: 390, height: 844 }
  },
  webServer: {
    command: (process.env.REWEAR_TEST_PYTHON || "python") + " tests/browser-server.py",
    url: "http://127.0.0.1:8471/health/",
    reuseExistingServer: false
  }
});
