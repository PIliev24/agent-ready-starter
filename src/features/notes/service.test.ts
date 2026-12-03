import { describe, expect, it, vi } from "vitest";
import { user } from "@/db/schema";
import { createTestDb } from "../../../tests/pglite-db";
import { createNote, deleteNote, listNotes, updateNote } from "./service";

const analytics = { capture: vi.fn(async () => {}) };
const clock = { now: () => new Date("2030-01-02T00:00:00Z") };

async function setup() {
  const db = await createTestDb();
  await db.insert(user).values([
    { id: "ada", name: "Ada", email: "ada@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
  return { db, analytics, clock };
}

describe("notes", () => {
  it("creates, lists, updates and deletes a user's own note", async () => {
    const deps = await setup();
    const created = await createNote(deps, "ada", { title: "Plan", body: "" });
    if (!created.ok) throw new Error("create failed");

    expect(await listNotes(deps.db, "ada")).toMatchObject([{ title: "Plan" }]);

    const updated = await updateNote(deps, "ada", {
      id: created.data.id,
      title: "Plan v2",
      body: "details",
    });
    expect(updated).toMatchObject({
      ok: true,
      data: { title: "Plan v2", updatedAt: clock.now() },
    });

    expect(await deleteNote(deps, "ada", { id: created.data.id })).toEqual({
      ok: true,
      data: { id: created.data.id },
    });
    expect(await listNotes(deps.db, "ada")).toEqual([]);
  });

  it("treats another user's note as missing", async () => {
    const deps = await setup();
    const created = await createNote(deps, "ada", { title: "Mine", body: "" });
    if (!created.ok) throw new Error("create failed");
    const id = created.data.id;

    expect(await listNotes(deps.db, "bob")).toEqual([]);
    expect(
      await updateNote(deps, "bob", { id, title: "Hijack", body: "" }),
    ).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(await deleteNote(deps, "bob", { id })).toMatchObject({
      ok: false,
      error: { code: "not_found" },
    });
    expect(await listNotes(deps.db, "ada")).toMatchObject([{ title: "Mine" }]);
  });
});
