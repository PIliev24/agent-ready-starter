"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { action } from "@/deps";
import { emailSignInInput, socialSignInInput } from "./schema";
import { requestMagicLink, socialSignInUrl } from "./service";

export const signInWithEmailAction = action(emailSignInInput, requestMagicLink);

export const signInWithProviderAction = action(
  socialSignInInput,
  async (deps, input) => {
    const result = await socialSignInUrl(deps, input);
    if (result.ok) redirect(result.data.url);
    return result;
  },
);

export const signOutAction = action(z.object({}), async (deps) => {
  await deps.auth.signOut();
  redirect("/");
});
