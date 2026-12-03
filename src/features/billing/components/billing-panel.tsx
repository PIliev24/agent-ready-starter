"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { openPortalAction, startCheckoutAction } from "../actions";
import type { BillingState } from "../schema";

export function BillingPanel({ state }: { state: BillingState }) {
  const t = useTranslations("Billing");
  const format = useFormatter();
  const [checkout, startCheckout, starting] = useActionState(
    startCheckoutAction,
    null,
  );
  const [portal, openPortal, opening] = useActionState(openPortalAction, null);

  if (!state.enabled) {
    return <p className="text-body-s text-muted-foreground">{t("disabled")}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body" data-testid="plan">
        {t(`plan.${state.plan}`)}
      </p>
      {state.currentPeriodEnd ? (
        <p className="text-body-s text-muted-foreground">
          {t("renews", {
            date: format.dateTime(state.currentPeriodEnd, {
              dateStyle: "medium",
            }),
          })}
        </p>
      ) : null}
      <div className="flex gap-2">
        {state.plan === "free" ? (
          <form action={startCheckout}>
            <Button type="submit" disabled={starting}>
              {t("upgrade")}
            </Button>
          </form>
        ) : null}
        {state.canManage ? (
          <form action={openPortal}>
            <Button type="submit" variant="outline" disabled={opening}>
              {t("manage")}
            </Button>
          </form>
        ) : null}
      </div>
      <FormError state={checkout} />
      <FormError state={portal} />
    </div>
  );
}
