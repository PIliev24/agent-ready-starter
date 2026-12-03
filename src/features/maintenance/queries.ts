import "server-only";
import { getDeps } from "@/deps";
import { cronAuthorized } from "@/lib/cron-auth";
import { logError, logInfo } from "@/lib/log";
import { purgeExpired } from "./service";

/** GET /api/cron/cleanup. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export async function cleanupCron(request: Request): Promise<Response> {
  if (!cronAuthorized(request)) return new Response(null, { status: 401 });
  const deps = getDeps();
  const result = await deps.monitorCron("cleanup", async () => {
    try {
      const counts = await purgeExpired(deps.db, deps.clock.now());
      logInfo("cron.cleanup", counts);
      return { status: 200, body: { ok: true, ...counts } };
    } catch (cause) {
      logError("cron.cleanup_failed", cause);
      await deps.errors.capture("cron.cleanup_failed", cause);
      return { status: 500, body: { ok: false } };
    }
  });
  return Response.json(result.body, { status: result.status });
}
