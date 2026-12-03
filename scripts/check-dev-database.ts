import { loadEnvConfig } from "@next/env";
import { assertDatabaseAllowed } from "./database-guard";

const override = process.env.ALLOW_PRODUCTION_DB;
loadEnvConfig(process.cwd(), true);
const url = process.env.DATABASE_URL;
if (url) {
  assertDatabaseAllowed(url, {
    DEV_DATABASE_HOST: process.env.DEV_DATABASE_HOST,
    ALLOW_PRODUCTION_DB: override,
  });
}
