import { describe, expect, it } from "vitest";
import { createTestDb } from "../../../tests/pglite-db";
import { healthReport } from "./service";

describe("healthReport", () => {
  it("reports the database and which adapters are live, never a key", async () => {
    const db = await createTestDb();
    const report = await healthReport(
      { db, adapters: { email: "log", billing: "disabled" } },
      { environment: "test", commit: null },
    );
    expect(report).toEqual({
      ok: true,
      database: "ok",
      environment: "test",
      commit: null,
      adapters: { email: "log", billing: "disabled" },
    });
  });
});
