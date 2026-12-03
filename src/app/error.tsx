"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { captureRenderError } from "@/adapters/sentry-browser";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ErrorPage");
  useEffect(() => captureRenderError(error), [error]);
  return (
    <>
      <h1 className="text-display">{t("title")}</h1>
      <p className="text-body text-muted-foreground">{t("body")}</p>
      <Button onClick={reset} className="self-start">
        {t("retry")}
      </Button>
    </>
  );
}
