import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cronJobs } from "@/lib/cron-jobs";

const root = path.resolve(import.meta.dirname, "..");
const vercel = JSON.parse(
  readFileSync(path.join(root, "vercel.json"), "utf8"),
) as {
  crons?: { path: string; schedule: string }[];
};

describe("cron jobs", () => {
  it("schedules exactly the jobs in lib/cron-jobs.ts, at the same times", () => {
    const scheduled = (vercel.crons ?? []).map((c) => [c.path, c.schedule]);
    const declared = Object.entries(cronJobs).map(([job, { schedule }]) => [
      `/api/cron/${job}`,
      schedule,
    ]);
    expect(scheduled.sort()).toEqual(declared.sort());
  });

  it("has a route for every job", () => {
    const missing = Object.keys(cronJobs).filter(
      (job) => !existsSync(path.join(root, `src/app/api/cron/${job}/route.ts`)),
    );
    expect(missing).toEqual([]);
  });
});
