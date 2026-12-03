import { err } from "@/lib/result";
import type { Billing } from "@/ports/billing";

/** No Stripe keys: billing pages say so and the webhook answers 404. */
export const disabledBilling: Billing = {
  enabled: false,
  checkoutUrl: async () => err("unavailable", "billingDisabled"),
  portalUrl: async () => err("unavailable", "billingDisabled"),
  parseWebhook: async () => err("not_found", "billingDisabled"),
};
