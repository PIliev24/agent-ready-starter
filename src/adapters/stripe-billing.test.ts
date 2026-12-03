import Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { stripeBilling, toBillingEvent } from "./stripe-billing";

const config = {
  secretKey: "sk_test_123",
  webhookSecret: "whsec_test_secret",
  priceId: "price_123",
};

function subscriptionEvent(type: string): Stripe.Event {
  return {
    id: "evt_1",
    object: "event",
    type,
    created: 1_700_000_000,
    data: {
      object: {
        id: "sub_1",
        object: "subscription",
        customer: "cus_1",
        status: "active",
        metadata: { userId: "user_1" },
        items: {
          data: [
            { price: { id: "price_123" }, current_period_end: 1_702_592_000 },
          ],
        },
      },
    },
  } as unknown as Stripe.Event;
}

describe("toBillingEvent", () => {
  it("reduces a subscription event to what the app stores", () => {
    expect(
      toBillingEvent(subscriptionEvent("customer.subscription.updated")),
    ).toEqual({
      kind: "subscription",
      occurredAt: new Date(1_700_000_000_000),
      subscriptionId: "sub_1",
      customerId: "cus_1",
      userId: "user_1",
      status: "active",
      priceId: "price_123",
      currentPeriodEnd: new Date(1_702_592_000_000),
    });
  });

  it("ignores events the app does not store", () => {
    expect(toBillingEvent(subscriptionEvent("invoice.paid"))).toEqual({
      kind: "ignored",
      type: "invoice.paid",
    });
  });
});

describe("parseWebhook", () => {
  const billing = stripeBilling(config);
  const payload = JSON.stringify(
    subscriptionEvent("customer.subscription.created"),
  );

  it("accepts a payload signed with the webhook secret", async () => {
    const signature = await Stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: config.webhookSecret,
    });
    const result = await billing.parseWebhook(payload, signature);
    expect(result).toMatchObject({ ok: true, data: { kind: "subscription" } });
  });

  it("rejects a forged or missing signature", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const forged = await Stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: "whsec_wrong",
    });
    expect((await billing.parseWebhook(payload, forged)).ok).toBe(false);
    expect((await billing.parseWebhook(payload, null)).ok).toBe(false);
  });
});
