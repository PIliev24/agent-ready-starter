import { loadEnvConfig } from "@next/env";

export type GuardEnv = {
  /** Host of the Neon dev branch, from .env.local. */
  DEV_DATABASE_HOST?: string;
  /** "1" lets a local command touch any database. Read from the shell only. */
  ALLOW_PRODUCTION_DB?: string;
};

export type GuardVerdict =
  | { ok: true; target: "local" | "dev" | "override" }
  | { ok: false; host: string };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Production is not detected. Every database off this machine counts as
 * production unless DEV_DATABASE_HOST names it, so a missing marker fails safe.
 */
export function checkDatabaseUrl(url: string, env: GuardEnv): GuardVerdict {
  const host = hostOf(url);
  if (host && LOCAL_HOSTS.has(host)) return { ok: true, target: "local" };
  if (env.ALLOW_PRODUCTION_DB === "1") return { ok: true, target: "override" };
  const dev = env.DEV_DATABASE_HOST?.trim().toLowerCase();
  if (host && dev && neonEndpoint(host) === neonEndpoint(dev)) {
    return { ok: true, target: "dev" };
  }
  return { ok: false, host: host || "an unparsable DATABASE_URL" };
}

export function refusalMessage(host: string): string {
  return [
    `Refusing to use the database at ${host}.`,
    "Local commands run only against a database on this machine or the host in DEV_DATABASE_HOST.",
    "Run `pnpm db:local`, or point .env.local at a Neon dev branch and name its host in DEV_DATABASE_HOST.",
    "To touch this database on purpose, prefix the command with ALLOW_PRODUCTION_DB=1.",
  ].join("\n");
}

/** Exits the process when the URL is refused. */
export function assertDatabaseAllowed(url: string, env: GuardEnv): void {
  const verdict = checkDatabaseUrl(url, env);
  if (!verdict.ok) {
    console.error(refusalMessage(verdict.host));
    process.exit(1);
  }
  if (verdict.target === "override") {
    console.error(`ALLOW_PRODUCTION_DB=1: using ${hostOf(url)}`);
  }
}

/**
 * Loads .env files and returns a DATABASE_URL a local command may use.
 * The override is read before .env.local loads, so it cannot be left on there.
 */
export function loadGuardedDatabaseUrl(): string {
  const override = process.env.ALLOW_PRODUCTION_DB;
  loadEnvConfig(process.cwd());
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required");
    process.exit(2);
  }
  assertDatabaseAllowed(url, {
    DEV_DATABASE_HOST: process.env.DEV_DATABASE_HOST,
    ALLOW_PRODUCTION_DB: override,
  });
  return url;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** Neon serves one branch on a direct and a `-pooler` host. */
function neonEndpoint(host: string): string {
  return host.replace(/^(ep-[^.]+)-pooler\./, "$1.");
}
