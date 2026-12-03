"use server";

import { revalidatePath } from "next/cache";
import { authedAction } from "@/deps";
import { createNoteInput, deleteNoteInput, updateNoteInput } from "./schema";
import { createNote, deleteNote, updateNote } from "./service";

export const createNoteAction = authedAction(
  createNoteInput,
  async (deps, input, userId) => {
    const result = await createNote(deps, userId, input);
    revalidatePath("/notes");
    return result;
  },
);

export const updateNoteAction = authedAction(
  updateNoteInput,
  async (deps, input, userId) => {
    const result = await updateNote(deps, userId, input);
    revalidatePath("/notes");
    return result;
  },
);

export const deleteNoteAction = authedAction(
  deleteNoteInput,
  async (deps, input, userId) => {
    const result = await deleteNote(deps, userId, input);
    revalidatePath("/notes");
    return result;
  },
);
