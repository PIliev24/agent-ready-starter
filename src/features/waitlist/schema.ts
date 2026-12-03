import { z } from "zod";
import type { ErrorKey } from "@/lib/result";

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "invalidEmail" satisfies ErrorKey }).max(254));

export const joinWaitlistInput = z.object({
  email,
  source: z.string().trim().max(40).optional(),
});

export type JoinWaitlistInput = z.output<typeof joinWaitlistInput>;

export type JoinWaitlistResult = { status: "joined" | "already_joined" };
