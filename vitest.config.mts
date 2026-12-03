import { availableParallelism } from "node:os";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts", "scripts/**/*.test.ts"],
    passWithNoTests: true,
    globalSetup: ["tests/pglite-global-setup.ts"],
    ...(process.env.CI ? { maxWorkers: availableParallelism() } : {}),
    testTimeout: 30_000,
  },
});
