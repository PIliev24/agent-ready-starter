import type { CronJob } from "@/lib/cron-jobs";

/**
 * Runs one cron job and reports its check-in. A throw or a 5xx result marks
 * the run failed; a run that never reports is flagged as missed. Reporting
 * never changes the job's result.
 */
export type CronMonitor = <T extends { status: number }>(
  job: CronJob,
  run: () => Promise<T>,
) => Promise<T>;
