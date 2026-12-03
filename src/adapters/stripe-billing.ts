import Stripe from "stripe";
import { logWarn } from "@/lib/log";
import { err, ok } from "@/lib/result";
import {
  subscriptionStatuses,
  type Billing,
  type BillingEvent,
  type SubscriptionStatus,
} from "@/ports/billing";

export type StripeConfig = {
  secretKey: string;
  webhookSecret: string;
  priceId: string;
};

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

function status(value: string): SubscriptionStatus {
  return (subscriptionStatuses as readonly string[]).includes(value)
    ? (value as SubscriptionStatus)
    : "incomplete";
}

/** Reduces a verified Stripe event to the fields the app stores. */
export function toBillingEvent(event: Stripe.Event): BillingEvent {
  if (!SUBSCRIPTION_EVENTS.has(event.type)) {
    return { kind: "ignored", type: event.type };
  }
  const subscription = event.data.object as Stripe.Subscription;
  const item = subscription.items.data[0];
  const periodEnd = item?.current_period_end;
  return {
    kind: "subscription",
    occurredAt: new Date(event.created * 1000),
    subscriptionId: subscription.id,
    customerId:
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer.id,
    userId: subscription.metadata.userId ?? null,
    status: status(subscription.status),
    priceId: item?.price.id ?? null,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
  };
}

export function stripeBilling(config: StripeConfig): Billing {
  const stripe = new Stripe(config.secretKey);
  return {
    enabled: true,
    async checkoutUrl({ userId, email, customerId, successUrl, cancelUrl }) {
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: config.priceId, quantity: 1 }],
        client_reference_id: userId,
        ...(customerId ? { customer: customerId } : { customer_email: email }),
        // The webhook reads the user id from the subscription, not the session.
        subscription_data: { metadata: { userId } },
        success_url: successUrl,
        cancel_url: cancelUrl,
      });
      return session.url
        ? ok({ url: session.url })
        : err("unexpected", "unexpected");
    },
    async portalUrl({ customerId, returnUrl }) {
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });
      return ok({ url: session.url });
    },
    async parseWebhook(payload, signature) {
      if (!signature) return err("unauthorized", "unauthorized");
      try {
        const event = await stripe.webhooks.constructEventAsync(
          payload,
          signature,
          config.webhookSecret,
        );
        return ok(toBillingEvent(event));
      } catch (cause) {
        logWarn("billing.webhook_rejected", {
          error: cause instanceof Error ? cause.name : "unknown",
        });
        return err("unauthorized", "unauthorized");
      }
    },
  };
}
