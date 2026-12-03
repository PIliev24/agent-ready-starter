"use server";

import { redirect } from "next/navigation";
import { authedAction } from "@/deps";
import { appUrl } from "@/lib/app-url";
import { err } from "@/lib/result";
import { noInput } from "./schema";
import { openPortal, startCheckout } from "./service";

export const startCheckoutAction = authedAction(
  noInput,
  async (deps, _input, userId) => {
    const session = await deps.auth.session();
    if (!session) return err("unauthorized", "signInRequired");
    const result = await startCheckout(deps, {
      userId,
      email: session.email,
      baseUrl: appUrl(),
    });
    if (!result.ok) return result;
    await deps.analytics.capture(userId, "checkout_started", {});
    redirect(result.data.url);
  },
);

export const openPortalAction = authedAction(
  noInput,
  async (deps, _input, userId) => {
    const result = await openPortal(deps, { userId, baseUrl: appUrl() });
    if (result.ok) redirect(result.data.url);
    return result;
  },
);
