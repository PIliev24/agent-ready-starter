import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { inject } from "vitest";
import type { Db } from "@/db/client";
import * as schema from "@/db/schema";

let snapshot: Blob | undefined;

/**
 * A fresh in-memory Postgres with the real migrations applied, loaded from
 * the copy tests/pglite-global-setup.ts migrated at the start of the run.
 */
export async function createTestDb(): Promise<Db> {
  snapshot ??= new Blob([readFileSync(inject("pgliteSnapshot"))]);
  const client = new PGlite({ loadDataDir: snapshot });
  await client.waitReady;
  return drizzle({ client, schema });
}
