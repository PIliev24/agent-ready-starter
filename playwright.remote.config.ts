import { defineConfig, devices } from "@playwright/test";

const url = process.env.SMOKE_URL;
if (!url) throw new Error("Set SMOKE_URL to the deployment to test.");

const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

/** Read-only specs against a deployed URL. They never write to its database. */
export default defineConfig({
  testDir: "e2e",
  testMatch: "smoke.spec.ts",
  retries: 1,
  reporter: process.env.CI ? "github" : "list",
  outputDir: "test-results-remote",
  use: {
    baseURL: new URL(url).origin,
    trace: "retain-on-failure",
    // Lets CI through Vercel Deployment Protection on a Preview.
    extraHTTPHeaders: bypass ? { "x-vercel-protection-bypass": bypass } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
