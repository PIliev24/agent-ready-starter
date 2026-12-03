import "server-only";
import { getDeps } from "@/deps";
import type { Note } from "./schema";
import { listNotes } from "./service";

/** Null when signed out; the page redirects to sign-in. */
export async function notesForCurrentUser(): Promise<Note[] | null> {
  const { db, auth } = getDeps();
  const session = await auth.session();
  if (!session) return null;
  return listNotes(db, session.userId);
}
