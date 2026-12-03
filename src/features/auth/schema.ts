import { z } from "zod";
import type { ErrorKey } from "@/lib/result";
import { socialProviders } from "@/ports/auth";

export const callbackPath = z.string().optional();

export const emailSignInInput = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "invalidEmail" satisfies ErrorKey }).max(254)),
  next: callbackPath,
});

export const socialSignInInput = z.object({
  provider: z.enum(socialProviders),
  next: callbackPath,
});
