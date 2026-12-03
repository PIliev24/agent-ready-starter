"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deleteNoteAction, updateNoteAction } from "../actions";
import type { Note } from "../schema";

export function NoteItem({ note }: { note: Note }) {
  const t = useTranslations("Notes");
  const [editing, setEditing] = useState(false);
  const [saved, save, saving] = useActionState(
    async (...args: Parameters<typeof updateNoteAction>) => {
      const result = await updateNoteAction(...args);
      if (result.ok) setEditing(false);
      return result;
    },
    null,
  );
  const [deleted, remove, removing] = useActionState(deleteNoteAction, null);

  return (
    <Card data-testid="note" className="flex flex-col gap-3">
      {editing ? (
        <form action={save} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={note.id} />
          <Input
            name="title"
            defaultValue={note.title}
            aria-label={t("titleLabel")}
            required
          />
          <Textarea
            name="body"
            defaultValue={note.body}
            aria-label={t("bodyLabel")}
            rows={3}
          />
          <FormError state={saved} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {t("save")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditing(false)}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <h2 className="text-title">{note.title}</h2>
          {note.body ? (
            <p className="text-body-s whitespace-pre-wrap text-muted-foreground">
              {note.body}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              {t("edit")}
            </Button>
            <form action={remove}>
              <input type="hidden" name="id" value={note.id} />
              <Button
                type="submit"
                size="sm"
                variant="destructive"
                disabled={removing}
              >
                {t("delete")}
              </Button>
            </form>
          </div>
          <FormError state={deleted} />
        </>
      )}
    </Card>
  );
}
