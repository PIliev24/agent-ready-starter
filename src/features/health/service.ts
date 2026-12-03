import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import type { HealthReport } from "./schema";

export async function healthReport(
  deps: { db: Db; adapters: Record<string, string> },
  meta: { environment: string; commit: string | null },
): Promise<HealthReport> {
  const database = await deps.db.execute(sql`select 1`).then(
    () => "ok" as const,
    () => "down" as const,
  );
  return {
    ok: database === "ok",
    database,
    environment: meta.environment,
    commit: meta.commit,
    adapters: deps.adapters,
  };
}
