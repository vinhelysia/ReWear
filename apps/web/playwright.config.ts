import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests", workers: 1,
  use: { baseURL: "http://127.0.0.1:4178", channel: process.env.REWEAR_BROWSER_CHANNEL || undefined },
  globalSetup: "./tests/start-server.ts",
});
