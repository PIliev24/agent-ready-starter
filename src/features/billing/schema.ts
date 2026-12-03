import { z } from "zod";
import type { SubscriptionStatus } from "@/ports/billing";

export const noInput = z.object({});

export type Plan = "free" | "pro";

export type BillingState = {
  enabled: boolean;
  plan: Plan;
  status: SubscriptionStatus | null;
  currentPeriodEnd: Date | null;
  /** True once the user has a Stripe customer, so the portal can open. */
  canManage: boolean;
};
