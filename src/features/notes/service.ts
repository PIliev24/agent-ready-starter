import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { notes } from "@/db/schema";
import { err, ok, type Result } from "@/lib/result";
import type { Analytics } from "@/ports/analytics";
import type { Clock } from "@/ports/clock";
import type { Note, NoteFields, UpdateNoteInput } from "./schema";

// Every query is scoped by user id in its WHERE clause, so another user's
// note id reads as missing and ids cannot be probed.

const columns = {
  id: notes.id,
  title: notes.title,
  body: notes.body,
  updatedAt: notes.updatedAt,
};

export async function listNotes(db: Db, userId: string): Promise<Note[]> {
  return db
    .select(columns)
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.updatedAt));
}

export async function createNote(
  deps: { db: Db; analytics: Analytics },
  userId: string,
  input: NoteFields,
): Promise<Result<Note>> {
  const [note] = await deps.db
    .insert(notes)
    .values({ userId, title: input.title, body: input.body })
    .returning(columns);
  await deps.analytics.capture(userId, "note_created", {});
  return note ? ok(note) : err("unexpected", "unexpected");
}

export async function updateNote(
  deps: { db: Db; clock: Clock },
  userId: string,
  input: UpdateNoteInput,
): Promise<Result<Note>> {
  const [note] = await deps.db
    .update(notes)
    .set({ title: input.title, body: input.body, updatedAt: deps.clock.now() })
    .where(and(eq(notes.id, input.id), eq(notes.userId, userId)))
    .returning(columns);
  return note ? ok(note) : err("not_found", "notFound");
}

export async function deleteNote(
  deps: { db: Db },
  userId: string,
  input: { id: string },
): Promise<Result<{ id: string }>> {
  const [row] = await deps.db
    .delete(notes)
    .where(and(eq(notes.id, input.id), eq(notes.userId, userId)))
    .returning({ id: notes.id });
  return row ? ok(row) : err("not_found", "notFound");
}
