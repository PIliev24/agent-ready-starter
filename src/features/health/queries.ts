import "server-only";
import { getDeps } from "@/deps";
import { healthReport } from "./service";

/** GET /api/health. Public: it names adapters, never keys or hosts. */
export async function healthResponse(): Promise<Response> {
  const report = await healthReport(getDeps(), {
    environment: process.env.VERCEL_ENV ?? "development",
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
  });
  return Response.json(report, {
    status: report.ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
