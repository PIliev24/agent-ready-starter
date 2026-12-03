import { describe, expect, it } from "vitest";
import { pushSubscriptions, user } from "@/db/schema";
import type { Push } from "@/ports/push";
import { createTestDb } from "../../../tests/pglite-db";
import { notifyUser, savePushSubscription } from "./service";

const sub = (n: number) => ({
  endpoint: `https://push.example/${n}`,
  p256dh: "key",
  auth: "auth",
});

describe("push", () => {
  it("sends to each browser and forgets the ones that are gone", async () => {
    const db = await createTestDb();
    await db
      .insert(user)
      .values({ id: "ada", name: "Ada", email: "ada@example.com" });
    await savePushSubscription(db, "ada", sub(1));
    await savePushSubscription(db, "ada", sub(2));
    await savePushSubscription(db, "ada", sub(2));

    const push: Push = {
      enabled: true,
      send: async (s) => (s.endpoint.endsWith("/2") ? "gone" : "sent"),
    };
    const result = await notifyUser({ db, push }, "ada", {
      title: "t",
      body: "b",
      url: "/",
    });

    expect(result).toEqual({ ok: true, data: { sent: 1, removed: 1 } });
    expect(
      await db
        .select({ endpoint: pushSubscriptions.endpoint })
        .from(pushSubscriptions),
    ).toEqual([{ endpoint: "https://push.example/1" }]);
  });
});
