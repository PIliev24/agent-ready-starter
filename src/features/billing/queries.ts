import "server-only";
import { getDeps } from "@/deps";
import { logInfo } from "@/lib/log";
import type { BillingState } from "./schema";
import { applyBillingEvent, billingState } from "./service";

export function billingForUser(userId: string): Promise<BillingState> {
  return billingState(getDeps(), userId);
}

/** POST /api/webhooks/stripe. The raw body is needed to check the signature. */
export async function stripeWebhook(request: Request): Promise<Response> {
  const deps = getDeps();
  if (!deps.billing.enabled) return new Response(null, { status: 404 });
  const parsed = await deps.billing.parseWebhook(
    await request.text(),
    request.headers.get("stripe-signature"),
  );
  if (!parsed.ok) return new Response(null, { status: 400 });
  const outcome = await applyBillingEvent(deps.db, parsed.data);
  logInfo("billing.webhook", { outcome });
  return Response.json({ received: true, outcome });
}
