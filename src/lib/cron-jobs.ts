/**
 * Every scheduled job, with its vercel.json schedule in UTC. The job name is
 * also its Healthchecks.io check slug and its route under /api/cron/.
 * tests/cron-jobs.test.ts keeps this table, vercel.json and the routes in sync.
 */
export const cronJobs = {
  cleanup: { schedule: "15 3 * * *", maxRuntimeMinutes: 5 },
} as const;

export type CronJob = keyof typeof cronJobs;
