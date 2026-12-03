import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const root = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

const featureMap = z
  .object({
    features: z.record(
      z.string().regex(/^[a-z][a-z0-9-]*$/),
      z.strictObject({
        purpose: z.string().min(1),
        routes: z.array(z.string().startsWith("/")),
        paths: z.array(z.string()).min(1),
        optional: z.boolean().optional(),
      }),
    ),
  })
  .parse(JSON.parse(read("features.json")));

function filesUnder(rel: string): string[] {
  return readdirSync(path.join(root, rel), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
    .map((d) =>
      path
        .relative(root, path.join(d.parentPath, d.name))
        .replaceAll("\\", "/"),
    );
}

function importSources(source: string): string[] {
  return [
    ...source.matchAll(
      /(?:import|export)[^"']*?from\s+["']([^"']+)["']|import\s*\(?\s*["']([^"']+)["']/g,
    ),
  ].map((m) => m[1] ?? m[2] ?? "");
}

const featureDirs = readdirSync(path.join(root, "src/features"), {
  withFileTypes: true,
})
  .filter((d) => d.isDirectory())
  .map((d) => `src/features/${d.name}`);

const sourceFiles = filesUnder("src").filter((f) => !f.endsWith(".test.ts"));

/** App Router paths for every page.tsx and route.ts under src/app. */
function appRoutes(): string[] {
  return filesUnder("src/app")
    .filter((f) => /\/(page\.tsx|route\.ts)$/.test(f))
    .map((f) => {
      const segments = f
        .replace(/^src\/app/, "")
        .replace(/\/(page\.tsx|route\.ts)$/, "")
        .split("/")
        .filter((s) => s && !/^\(.*\)$/.test(s));
      return `/${segments.join("/")}`;
    });
}

describe("features.json", () => {
  it("points only at paths that exist", () => {
    const missing = Object.values(featureMap.features)
      .flatMap((f) => f.paths)
      .filter((p) => !existsSync(path.join(root, p)));
    expect(missing).toEqual([]);
  });

  it("lists every folder in src/features", () => {
    const listed = new Set(
      Object.values(featureMap.features).flatMap((f) => f.paths),
    );
    expect(featureDirs.filter((d) => !listed.has(d))).toEqual([]);
  });

  it("names only routes the app serves, and every route is owned by a feature", () => {
    const served = new Set(appRoutes());
    const listed = Object.values(featureMap.features).flatMap((f) => f.routes);
    expect(listed.filter((r) => !served.has(r))).toEqual([]);
    const unowned = [...served].filter(
      (r) => !listed.includes(r) && r !== "/sentry-tunnel",
    );
    expect(unowned).toEqual([]);
  });

  it("gives every feature a pure service.ts", () => {
    expect(
      featureDirs.filter((d) => !existsSync(path.join(root, d, "service.ts"))),
    ).toEqual([]);
  });
});

describe("source rules", () => {
  it("keeps service.ts free of deps, adapters, env, framework and vendor SDKs", () => {
    const forbidden =
      /^(@\/deps|@\/adapters\/|@\/lib\/env|next(\/|$)|next-intl|react(-dom)?(\/|$)|posthog-|@sentry\/|@neondatabase\/|drizzle-orm\/neon-|drizzle-orm\/node-postgres$|pg$|stripe$|resend$|better-auth)/;
    const offenders = sourceFiles
      .filter((f) => f.endsWith("/service.ts"))
      .flatMap((f) =>
        importSources(read(f))
          .filter((s) => forbidden.test(s))
          .map((s) => `${f} -> ${s}`),
      );
    expect(offenders).toEqual([]);
  });

  it('starts every actions.ts with "use server"', () => {
    const missing = sourceFiles
      .filter((f) => f.endsWith("/actions.ts"))
      .filter((f) => !/^["']use server["'];?/.test(read(f)));
    expect(missing).toEqual([]);
  });

  it("keeps server-only modules out of client files", () => {
    const serverOnly = /^(@\/deps|@\/db\/|@\/lib\/env|server-only)/;
    const offenders = sourceFiles
      .filter((f) => /^["']use client["']/.test(read(f)))
      .flatMap((f) =>
        importSources(read(f))
          .filter((s) => serverOnly.test(s))
          .map((s) => `${f} -> ${s}`),
      );
    expect(offenders).toEqual([]);
  });

  it("parses imports the way the rules above assume", () => {
    expect(
      importSources(
        'import "server-only";\nimport { a } from "@/deps";\nimport type { Db } from "@/db/client";\nexport { b } from "./x";\nconst { Client } = await import("pg");',
      ),
    ).toEqual(["server-only", "@/deps", "@/db/client", "./x", "pg"]);
  });
});
