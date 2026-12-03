"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useAnalytics } from "@/ports/analytics-client";
import { signOutAction } from "../actions";

export function SignOutButton() {
  const t = useTranslations("Nav");
  const analytics = useAnalytics();
  const [, signOut, pending] = useActionState(signOutAction, null);
  return (
    <form action={signOut} onSubmit={() => analytics.reset()}>
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        {t("signOut")}
      </Button>
    </form>
  );
}
