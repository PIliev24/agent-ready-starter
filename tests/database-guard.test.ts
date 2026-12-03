import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { checkDatabaseUrl } from "../scripts/database-guard";

const prod =
  "postgresql://user:secret@ep-fake-prod-000000.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const devHost = "ep-fake-dev-111111.eu-central-1.aws.neon.tech";
const dev = `postgresql://user:secret@${devHost}/neondb?sslmode=require`;
const devPooler = `postgresql://user:secret@ep-fake-dev-111111-pooler.eu-central-1.aws.neon.tech/neondb`;

describe("checkDatabaseUrl", () => {
  it("allows databases on this machine", () => {
    for (const url of [
      "postgresql://app:app@127.0.0.1:55432/app",
      "postgresql://app:app@localhost:5432/app",
      "postgres://app:app@[::1]:5432/app",
    ]) {
      expect(checkDatabaseUrl(url, {})).toEqual({ ok: true, target: "local" });
    }
  });

  it("refuses any remote host with no marker", () => {
    expect(checkDatabaseUrl(prod, {})).toEqual({
      ok: false,
      host: "ep-fake-prod-000000.eu-central-1.aws.neon.tech",
    });
    expect(checkDatabaseUrl("postgresql://u:p@db.example.com/x", {})).toEqual({
      ok: false,
      host: "db.example.com",
    });
  });

  it("allows the dev branch host, direct or pooled, and nothing else", () => {
    const env = { DEV_DATABASE_HOST: devHost };
    expect(checkDatabaseUrl(dev, env)).toEqual({ ok: true, target: "dev" });
    expect(checkDatabaseUrl(devPooler, env)).toEqual({
      ok: true,
      target: "dev",
    });
    expect(checkDatabaseUrl(prod, env)).toEqual({
      ok: false,
      host: "ep-fake-prod-000000.eu-central-1.aws.neon.tech",
    });
  });

  it("allows production only with ALLOW_PRODUCTION_DB=1", () => {
    expect(checkDatabaseUrl(prod, { ALLOW_PRODUCTION_DB: "1" })).toEqual({
      ok: true,
      target: "override",
    });
    expect(checkDatabaseUrl(prod, { ALLOW_PRODUCTION_DB: "true" }).ok).toBe(
      false,
    );
  });

  it("refuses a URL it cannot parse", () => {
    expect(checkDatabaseUrl("not a url", {})).toEqual({
      ok: false,
      host: "an unparsable DATABASE_URL",
    });
  });
});

describe("every script that opens a database is guarded", () => {
  it("imports the guard", () => {
    const opensDb =
      /createDb\(|new (?:pg\.)?(?:Pool|Client)\(|migrate\(|dbCredentials/;
    const files = [
      ...readdirSync("scripts")
        .filter((f) => /\.(ts|mts|mjs|js)$/.test(f) && !f.endsWith(".test.ts"))
        .map((f) => join("scripts", f)),
      "drizzle.config.ts",
    ];
    const unguarded = files.filter((f) => {
      const source = readFileSync(f, "utf8");
      return (
        opensDb.test(source) &&
        !/from "\.\/(?:scripts\/)?database-guard"/.test(source)
      );
    });
    expect(unguarded).toEqual([]);
  });
});

describe("local commands against a production URL", () => {
  // An empty cwd loads no .env file, so only the env below reaches the command.
  const cwd = mkdtempSync(join(tmpdir(), "app-guard-"));
  const env = (extra: Record<string, string> = {}) => ({
    NODE_ENV: "test" as const,
    PATH: process.env.PATH ?? "",
    DATABASE_URL: prod,
    ...extra,
  });

  it("db:migrate refuses before it connects", () => {
    const result = spawnSync(
      resolve("node_modules/.bin/drizzle-kit"),
      ["migrate", "--config", resolve("drizzle.config.ts")],
      { encoding: "utf8", env: env(), timeout: 60_000 },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Refusing to use the database at");
    expect(result.stderr).not.toContain("secret");
  });

  it("pnpm dev's check refuses, and passes with the override", () => {
    const run = (extra?: Record<string, string>) =>
      spawnSync(
        resolve("node_modules/.bin/tsx"),
        [resolve("scripts/check-dev-database.ts")],
        { cwd, encoding: "utf8", env: env(extra), timeout: 30_000 },
      );
    expect(run().status).toBe(1);
    expect(run({ ALLOW_PRODUCTION_DB: "1" }).status).toBe(0);
    expect(run({ DEV_DATABASE_HOST: devHost }).status).toBe(1);
  });
});
