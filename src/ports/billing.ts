import type { Result } from "@/lib/result";

export const subscriptionStatuses = [
  "incomplete",
  "incomplete_expired",
  "trialing",
  "active",
  "past_due",
  "canceled",
  "unpaid",
  "paused",
] as const;
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

/** A provider webhook, reduced to what the app stores. */
export type BillingEvent =
  | {
      kind: "subscription";
      /** When the provider created the event. Older events never overwrite newer state. */
      occurredAt: Date;
      subscriptionId: string;
      customerId: string;
      userId: string | null;
      status: SubscriptionStatus;
      priceId: string | null;
      currentPeriodEnd: Date | null;
    }
  | { kind: "ignored"; type: string };

export type Billing = {
  enabled: boolean;
  checkoutUrl(input: {
    userId: string;
    email: string;
    customerId: string | null;
    successUrl: string;
    cancelUrl: string;
  }): Promise<Result<{ url: string }>>;
  portalUrl(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<Result<{ url: string }>>;
  /** Verifies the signature before anything is parsed. */
  parseWebhook(
    payload: string,
    signature: string | null,
  ): Promise<Result<BillingEvent>>;
};
