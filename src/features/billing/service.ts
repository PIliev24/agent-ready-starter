import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { subscriptions, user } from "@/db/schema";
import { err, type Result } from "@/lib/result";
import type { Billing, BillingEvent } from "@/ports/billing";
import type { BillingState } from "./schema";

const PAYING = new Set(["active", "trialing", "past_due"]);

async function latestSubscription(db: Db, userId: string) {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .orderBy(desc(subscriptions.eventAt))
    .limit(1);
  return row ?? null;
}

export async function billingState(
  deps: { db: Db; billing: Billing },
  userId: string,
): Promise<BillingState> {
  const row = await latestSubscription(deps.db, userId);
  const status = (row?.status ?? null) as BillingState["status"];
  return {
    enabled: deps.billing.enabled,
    plan: status && PAYING.has(status) ? "pro" : "free",
    status,
    currentPeriodEnd: row?.currentPeriodEnd ?? null,
    canManage: Boolean(row?.customerId),
  };
}

export type ApplyOutcome = "stored" | "stale" | "ignored" | "unknown_user";

/**
 * Idempotent and order-safe: Stripe retries and reorders webhooks, so a row
 * only moves forward to a newer event, and a replay changes nothing.
 */
export async function applyBillingEvent(
  db: Db,
  event: BillingEvent,
): Promise<ApplyOutcome> {
  if (event.kind === "ignored" || !event.userId) return "ignored";
  const [owner] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, event.userId));
  if (!owner) return "unknown_user";

  const values = {
    id: event.subscriptionId,
    userId: event.userId,
    customerId: event.customerId,
    status: event.status,
    priceId: event.priceId,
    currentPeriodEnd: event.currentPeriodEnd,
    eventAt: event.occurredAt,
    updatedAt: new Date(),
  };
  const written = await db
    .insert(subscriptions)
    .values(values)
    .onConflictDoUpdate({
      target: subscriptions.id,
      set: values,
      setWhere: sql`${subscriptions.eventAt} < ${event.occurredAt}`,
    })
    .returning({ id: subscriptions.id });
  return written.length > 0 ? "stored" : "stale";
}

export async function startCheckout(
  deps: { db: Db; billing: Billing },
  input: { userId: string; email: string; baseUrl: string },
): Promise<Result<{ url: string }>> {
  const row = await latestSubscription(deps.db, input.userId);
  if (row && PAYING.has(row.status))
    return err("conflict", "alreadySubscribed");
  return deps.billing.checkoutUrl({
    userId: input.userId,
    email: input.email,
    customerId: row?.customerId ?? null,
    successUrl: `${input.baseUrl}/account?checkout=success`,
    cancelUrl: `${input.baseUrl}/account`,
  });
}

export async function openPortal(
  deps: { db: Db; billing: Billing },
  input: { userId: string; baseUrl: string },
): Promise<Result<{ url: string }>> {
  const row = await latestSubscription(deps.db, input.userId);
  if (!row) return err("not_found", "notFound");
  return deps.billing.portalUrl({
    customerId: row.customerId,
    returnUrl: `${input.baseUrl}/account`,
  });
}
