import { defineConfig, devices } from "@playwright/test";
import { OUTBOX_FILE } from "./e2e/outbox";

const port = Number(process.env.E2E_PORT ?? 3100);
const databaseUrl =
  process.env.E2E_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgresql://app:app@127.0.0.1:5432/app";

/** An address in 198.18.0.0/15, the range reserved for benchmark tests. */
function randomTestIp(): string {
  const byte = () => Math.floor(Math.random() * 254) + 1;
  return `198.18.${byte()}.${byte()}`;
}

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    // Its own client IP, so repeated runs on one database never exhaust the
    // per-IP email limit that loopback would otherwise share.
    extraHTTPHeaders: { "x-real-ip": randomTestIp() },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // CI and ci:local build once before Playwright and set E2E_SKIP_BUILD=1.
  webServer: {
    command: process.env.E2E_SKIP_BUILD
      ? `pnpm start --port ${port}`
      : `pnpm build && pnpm start --port ${port}`,
    url: `http://localhost:${port}/api/health`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    // No service keys: every adapter runs its local fallback. Email goes to
    // the outbox file, where the specs read sign-in links.
    env: {
      DATABASE_URL: databaseUrl,
      APP_URL: `http://localhost:${port}`,
      BETTER_AUTH_SECRET: "e2e-only-secret-not-for-any-deployment-000",
      EMAIL_OUTBOX_FILE: OUTBOX_FILE,
    },
  },
});
