import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = resolve(import.meta.dirname, "../drizzle");

/**
 * Migrations run before the code that needs them is live, and every Preview
 * shares one database. A column the running code does not write must accept
 * that code's inserts.
 */
describe("migrations keep the running code's inserts working", () => {
  const statements = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .flatMap((name) =>
      readFileSync(resolve(dir, name), "utf8")
        .split("--> statement-breakpoint")
        .map((statement) => ({ name, statement: statement.trim() })),
    );

  it("adds no NOT NULL column without a default", () => {
    const unsafe = statements.filter(
      ({ statement }) =>
        /ADD COLUMN/i.test(statement) &&
        /NOT NULL/i.test(statement) &&
        !/DEFAULT/i.test(statement),
    );
    expect(unsafe).toEqual([]);
  });

  it("never sets NOT NULL on an existing column", () => {
    const unsafe = statements.filter(({ statement }) =>
      /SET NOT NULL/i.test(statement),
    );
    expect(unsafe).toEqual([]);
  });
});
