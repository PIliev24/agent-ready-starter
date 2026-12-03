"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAnalytics } from "@/ports/analytics-client";
import type { SocialProvider } from "@/ports/auth";
import { signInWithEmailAction, signInWithProviderAction } from "../actions";

export function SignInForm({
  next,
  providers,
}: {
  next?: string;
  providers: readonly SocialProvider[];
}) {
  const t = useTranslations("SignIn");
  const analytics = useAnalytics();
  const [emailState, sendLink, sending] = useActionState(
    signInWithEmailAction,
    null,
  );
  const [providerState, startProvider, redirecting] = useActionState(
    signInWithProviderAction,
    null,
  );

  if (emailState?.ok) {
    return (
      <p role="status" className="text-body">
        {t("checkEmail")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        action={sendLink}
        onSubmit={() =>
          analytics.track("sign_in_requested", { method: "magic_link" })
        }
        className="flex flex-col gap-3"
      >
        <Label htmlFor="sign-in-email">{t("emailLabel")}</Label>
        <Input
          id="sign-in-email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <FormError state={emailState} />
        <Button type="submit" disabled={sending}>
          {t("sendLink")}
        </Button>
      </form>
      {providers.map((provider) => (
        <form
          key={provider}
          action={startProvider}
          onSubmit={() =>
            analytics.track("sign_in_requested", { method: provider })
          }
        >
          <input type="hidden" name="provider" value={provider} />
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <Button
            type="submit"
            variant="outline"
            className="w-full"
            disabled={redirecting}
          >
            {t(`continueWith.${provider}`)}
          </Button>
        </form>
      ))}
      <FormError state={providerState} />
    </div>
  );
}
