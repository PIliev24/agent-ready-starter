import type { CronMonitor } from "@/ports/cron-monitor";

export type HealthchecksConfig = {
  /** Project ping key. Part of every ping URL, so URLs never reach the logs. */
  pingKey: string;
  /** Appended to the job name. Empty in production, "-preview" on Previews. */
  slugSuffix: string;
  baseUrl?: string;
  timeoutMs?: number;
};

type Signal = "start" | "success" | "fail";

const BASE_URL = "https://hc-ping.com";
const TIMEOUT_MS = 3000;
const ATTEMPTS = 2;

/**
 * Pings Healthchecks.io at start, success and failure. A run id ties the
 * pings of one run together, so two overlapping runs cannot cross.
 * A ping that fails or times out is logged and dropped: Healthchecks being
 * down never fails or blocks the job.
 */
export function healthchecksCronMonitor(
  config: HealthchecksConfig,
  fetchImpl: typeof fetch = fetch,
): CronMonitor {
  const base = config.baseUrl ?? BASE_URL;
  const timeoutMs = config.timeoutMs ?? TIMEOUT_MS;
  const key = encodeURIComponent(config.pingKey);

  async function ping(
    slug: string,
    rid: string,
    signal: Signal,
    body: string,
  ): Promise<void> {
    const path = signal === "success" ? "" : `/${signal}`;
    const url = `${base}/${key}/${slug}${path}?rid=${rid}`;
    let reason = "";
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      try {
        const response = await fetchImpl(url, {
          method: "POST",
          body,
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) return;
        reason = `http_${response.status}`;
        if (response.status < 500) break;
      } catch (error) {
        reason = error instanceof Error ? error.name : "unknown";
      }
    }
    console.warn(
      JSON.stringify({
        event: "cron.healthchecks_ping_failed",
        slug,
        signal,
        reason,
      }),
    );
  }

  return async (job, run) => {
    const slug = `${job}${config.slugSuffix}`;
    const rid = crypto.randomUUID();
    const started = ping(slug, rid, "start", "");
    let result;
    try {
      result = await run();
    } catch (error) {
      await started;
      const name = error instanceof Error ? error.name : "unknown";
      await ping(slug, rid, "fail", `threw ${name}`);
      throw error;
    }
    // A success that lands before its start would leave the check running.
    await started;
    const signal = result.status >= 500 ? "fail" : "success";
    await ping(slug, rid, signal, `status ${result.status}`);
    return result;
  };
}
