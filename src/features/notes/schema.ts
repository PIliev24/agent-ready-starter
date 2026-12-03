import { z } from "zod";
import type { ErrorKey } from "@/lib/result";

export const noteFields = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "required" satisfies ErrorKey })
    .max(120, { error: "tooLong" satisfies ErrorKey }),
  body: z
    .string()
    .trim()
    .max(5000, { error: "tooLong" satisfies ErrorKey })
    .default(""),
});

export const noteId = z.object({ id: z.uuid() });

export const createNoteInput = noteFields;
export const updateNoteInput = noteFields.extend(noteId.shape);
export const deleteNoteInput = noteId;

export type NoteFields = z.output<typeof noteFields>;
export type UpdateNoteInput = z.output<typeof updateNoteInput>;

export type Note = {
  id: string;
  title: string;
  body: string;
  updatedAt: Date;
};
