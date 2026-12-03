import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { pushSubscriptions } from "@/db/schema";
import { ok, type Result } from "@/lib/result";
import type { Push, PushMessage } from "@/ports/push";
import type { SubscribeInput } from "./schema";

/** One row per browser endpoint. Re-subscribing moves the endpoint to this user. */
export async function savePushSubscription(
  db: Db,
  userId: string,
  input: SubscribeInput,
): Promise<Result<null>> {
  await db
    .insert(pushSubscriptions)
    .values({ userId, ...input })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId, p256dh: input.p256dh, auth: input.auth },
    });
  return ok(null);
}

export async function removePushSubscription(
  db: Db,
  userId: string,
  endpoint: string,
): Promise<Result<null>> {
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.userId, userId),
        eq(pushSubscriptions.endpoint, endpoint),
      ),
    );
  return ok(null);
}

/** Sends to every browser of the user and forgets the ones the browser dropped. */
export async function notifyUser(
  deps: { db: Db; push: Push },
  userId: string,
  message: PushMessage,
): Promise<Result<{ sent: number; removed: number }>> {
  const rows = await deps.db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
  let sent = 0;
  let removed = 0;
  for (const row of rows) {
    const status = await deps.push.send(row, message);
    if (status === "sent") sent += 1;
    if (status === "gone") {
      await deps.db
        .delete(pushSubscriptions)
        .where(eq(pushSubscriptions.id, row.id));
      removed += 1;
    }
  }
  return ok({ sent, removed });
}
