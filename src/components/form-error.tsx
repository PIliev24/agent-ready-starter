"use client";

import { useTranslations } from "next-intl";
import type { ActionState } from "@/lib/action";
import type { ErrorKey } from "@/lib/result";

/** Shows a failed action's error, or its first field error, translated. */
export function FormError({ state }: { state: ActionState<unknown> }) {
  const t = useTranslations("Errors");
  if (!state || state.ok) return null;
  const field = Object.values(state.error.fieldErrors ?? {})
    .flat()
    .find((m): m is string => typeof m === "string");
  const key = (
    field && t.has(field as ErrorKey) ? field : state.error.message
  ) as ErrorKey;
  return (
    <p role="alert" className="text-body-s text-destructive">
      {t(key)}
    </p>
  );
}
