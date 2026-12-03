import { defineConfig } from "drizzle-kit";
import { loadGuardedDatabaseUrl } from "./scripts/database-guard";

const offline = process.argv.some(
  (arg) => arg === "generate" || arg === "check",
);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: offline ? "" : loadGuardedDatabaseUrl() },
});
