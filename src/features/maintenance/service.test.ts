import { describe, expect, it } from "vitest";
import { rateLimitHits, session, user, verification } from "@/db/schema";
import { createTestDb } from "../../../tests/pglite-db";
import { purgeExpired } from "./service";

const now = new Date("2030-01-10T00:00:00Z");
const past = new Date("2030-01-01T00:00:00Z");
const future = new Date("2030-02-01T00:00:00Z");

describe("purgeExpired", () => {
  it("deletes only expired rows, and a second run finds nothing", async () => {
    const db = await createTestDb();
    await db
      .insert(user)
      .values({ id: "ada", name: "Ada", email: "ada@example.com" });
    await db.insert(session).values([
      { id: "s1", token: "t1", userId: "ada", expiresAt: past },
      { id: "s2", token: "t2", userId: "ada", expiresAt: future },
    ]);
    await db.insert(verification).values([
      { id: "v1", identifier: "i1", value: "x", expiresAt: past },
      { id: "v2", identifier: "i2", value: "x", expiresAt: future },
    ]);

    await db.insert(rateLimitHits).values([
      { key: "ended", windowStart: new Date("2030-01-09T23:00:00Z"), count: 3 },
      {
        key: "current",
        windowStart: now,
        count: 3,
      },
    ]);

    expect(await purgeExpired(db, now)).toEqual({
      sessions: 1,
      verifications: 1,
      rateLimitWindows: 1,
    });
    expect(await purgeExpired(db, now)).toEqual({
      sessions: 0,
      verifications: 0,
      rateLimitWindows: 0,
    });
    expect(await db.select({ id: session.id }).from(session)).toEqual([
      { id: "s2" },
    ]);
    expect(
      await db.select({ key: rateLimitHits.key }).from(rateLimitHits),
    ).toEqual([{ key: "current" }]);
  });
});
