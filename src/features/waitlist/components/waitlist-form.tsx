"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/form-error";
import { joinWaitlistAction } from "../actions";

export function WaitlistForm({ source }: { source?: string }) {
  const t = useTranslations("Waitlist");
  const [state, submit, pending] = useActionState(joinWaitlistAction, null);

  if (state?.ok) {
    return (
      <p role="status" className="text-body">
        {t(state.data.status === "joined" ? "joined" : "alreadyJoined")}
      </p>
    );
  }

  return (
    <form action={submit} className="flex flex-col gap-3">
      <Label htmlFor="waitlist-email">{t("emailLabel")}</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="waitlist-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder={t("emailPlaceholder")}
          aria-invalid={state?.ok === false || undefined}
        />
        {source ? <input type="hidden" name="source" value={source} /> : null}
        <Button type="submit" disabled={pending}>
          {t("submit")}
        </Button>
      </div>
      <FormError state={state} />
    </form>
  );
}
