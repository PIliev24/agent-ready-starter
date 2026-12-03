import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { sql } from "drizzle-orm";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

/** Driver-agnostic so tests can pass a PGlite database. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export function isNeonUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".neon.tech");
  } catch {
    return false;
  }
}

/** The RateCounter behind the email limit. One atomic upsert per hit. */
export async function countRateHit(
  db: Db,
  key: string,
  windowStart: Date,
): Promise<number> {
  const table = schema.rateLimitHits;
  const [row] = await db
    .insert(table)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [table.key, table.windowStart],
      set: { count: sql`${table.count} + 1` },
    })
    .returning({ count: table.count });
  return row?.count ?? 1;
}

/**
 * A pool emits `error` when an idle client's socket drops. Without a listener
 * Node throws it as an uncaught exception and the function dies.
 */
function logIdleClientError(cause: Error) {
  console.error("Idle database client failed", cause);
}

/** Neon serverless on *.neon.tech. node-postgres for Docker and other hosts. */
export function createDb(url: string): Db {
  if (isNeonUrl(url)) {
    const client = new NeonPool({ connectionString: url });
    client.on("error", logIdleClientError);
    return drizzleNeon({ client, schema });
  }
  const client = new PgPool({ connectionString: url });
  client.on("error", logIdleClientError);
  return drizzlePg({ client, schema });
}
