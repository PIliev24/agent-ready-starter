import type { Push } from "@/ports/push";

/** Optional push module, no VAPID keys: log instead of sending. */
export const logPush: Push = {
  enabled: false,
  async send(_subscription, message) {
    console.info(JSON.stringify({ event: "push.skip", title: message.title }));
    return "skipped";
  },
};
