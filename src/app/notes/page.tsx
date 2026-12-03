import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireSession } from "@/features/auth/queries";
import { NoteForm } from "@/features/notes/components/note-form";
import { NoteItem } from "@/features/notes/components/note-item";
import { notesForCurrentUser } from "@/features/notes/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Notes"))("title") };
}

export default async function NotesPage() {
  await requireSession("/notes");
  const notes = (await notesForCurrentUser()) ?? [];
  const t = await getTranslations("Notes");
  return (
    <>
      <h1 className="text-display">{t("title")}</h1>
      <NoteForm />
      {notes.length === 0 ? (
        <p className="text-body-s text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((note) => (
            <li key={note.id}>
              <NoteItem note={note} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
