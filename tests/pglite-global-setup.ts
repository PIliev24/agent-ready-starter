import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    pgliteSnapshot: string;
  }
}

/**
 * Starting PGlite and running every migration costs about half a second.
 * Do it once per run; each test database loads a copy of the result.
 */
export default async function setup(project: TestProject) {
  const dir = mkdtempSync(join(tmpdir(), "app-pglite-"));
  const snapshot = join(dir, "migrated.tar");
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder: "drizzle" });
  const file = await db.$client.dumpDataDir("none");
  writeFileSync(snapshot, Buffer.from(await file.arrayBuffer()));
  await db.$client.close();
  project.provide("pgliteSnapshot", snapshot);
  return () => rmSync(dir, { recursive: true, force: true });
}
