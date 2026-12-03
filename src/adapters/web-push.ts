import webpush from "web-push";
import { logError } from "@/lib/log";
import type { Push } from "@/ports/push";

/** Optional push module. Delete with src/features/push (see its README.md). */
export function webPushAdapter(keys: {
  publicKey: string;
  privateKey: string;
  subject: string;
}): Push {
  webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  return {
    enabled: true,
    async send(subscription, message) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify(message),
        );
        return "sent";
      } catch (cause) {
        const status =
          cause && typeof cause === "object" && "statusCode" in cause
            ? Number(cause.statusCode)
            : 0;
        // The browser dropped the subscription. The caller deletes the row.
        if (status === 404 || status === 410) return "gone";
        logError("push.send_failed", cause, { status });
        return "skipped";
      }
    },
  };
}
