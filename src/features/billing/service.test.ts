import { describe, expect, it } from "vitest";
import { disabledBilling } from "@/adapters/disabled-billing";
import { user } from "@/db/schema";
import type { BillingEvent } from "@/ports/billing";
import { createTestDb } from "../../../tests/pglite-db";
import { applyBillingEvent, billingState, startCheckout } from "./service";

function event(overrides: Partial<BillingEvent & { kind: "subscription" }>) {
  return {
    kind: "subscription",
    occurredAt: new Date("2030-01-01T00:00:00Z"),
    subscriptionId: "sub_1",
    customerId: "cus_1",
    userId: "ada",
    status: "active",
    priceId: "price_1",
    currentPeriodEnd: new Date("2030-02-01T00:00:00Z"),
    ...overrides,
  } as BillingEvent;
}

async function setup() {
  const db = await createTestDb();
  await db
    .insert(user)
    .values({ id: "ada", name: "Ada", email: "ada@example.com" });
  return { db, billing: disabledBilling };
}

describe("applyBillingEvent", () => {
  it("stores a subscription and makes the user pro", async () => {
    const deps = await setup();
    expect(await applyBillingEvent(deps.db, event({}))).toBe("stored");
    expect(await billingState(deps, "ada")).toMatchObject({
      plan: "pro",
      status: "active",
      canManage: true,
    });
  });

  it("ignores a replay and an older event that arrives late", async () => {
    const deps = await setup();
    const canceled = event({
      status: "canceled",
      occurredAt: new Date("2030-01-05T00:00:00Z"),
    });
    await applyBillingEvent(deps.db, canceled);

    expect(await applyBillingEvent(deps.db, canceled)).toBe("stale");
    expect(await applyBillingEvent(deps.db, event({}))).toBe("stale");
    expect(await billingState(deps, "ada")).toMatchObject({
      plan: "free",
      status: "canceled",
    });
  });

  it("skips events with no known user", async () => {
    const deps = await setup();
    expect(await applyBillingEvent(deps.db, event({ userId: null }))).toBe(
      "ignored",
    );
    expect(await applyBillingEvent(deps.db, event({ userId: "ghost" }))).toBe(
      "unknown_user",
    );
    expect(
      await applyBillingEvent(deps.db, { kind: "ignored", type: "x" }),
    ).toBe("ignored");
  });
});

describe("startCheckout", () => {
  it("refuses a second subscription", async () => {
    const deps = await setup();
    await applyBillingEvent(deps.db, event({}));
    expect(
      await startCheckout(deps, {
        userId: "ada",
        email: "ada@example.com",
        baseUrl: "http://localhost:3000",
      }),
    ).toMatchObject({ ok: false, error: { code: "conflict" } });
  });

  it("reports billing as unavailable without Stripe keys", async () => {
    const deps = await setup();
    expect(
      await startCheckout(deps, {
        userId: "ada",
        email: "ada@example.com",
        baseUrl: "http://localhost:3000",
      }),
    ).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });
});
