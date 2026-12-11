import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir:"./pwa-tests", outputDir:"./test-results/pwa", globalSetup:"./pwa-tests/start-preview.ts",
  use:{ baseURL:"http://127.0.0.1:4182", channel:process.env.REWEAR_BROWSER_CHANNEL || undefined },
});
