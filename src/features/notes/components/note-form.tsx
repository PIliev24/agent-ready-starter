"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createNoteAction } from "../actions";

export function NoteForm() {
  const t = useTranslations("Notes");
  const [state, submit, pending] = useActionState(createNoteAction, null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={submit} className="flex flex-col gap-3">
      <Label htmlFor="note-title">{t("titleLabel")}</Label>
      <Input id="note-title" name="title" required maxLength={120} />
      <Label htmlFor="note-body">{t("bodyLabel")}</Label>
      <Textarea id="note-body" name="body" rows={3} maxLength={5000} />
      <FormError state={state} />
      <Button type="submit" disabled={pending} className="self-start">
        {t("add")}
      </Button>
    </form>
  );
}
