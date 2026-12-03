import "server-only";
import { after } from "next/server";
import { PostHog } from "posthog-node";
import { distinctId, parseAnalyticsEvent } from "@/lib/analytics-events";
import type { Analytics } from "@/ports/analytics";
import { posthogHosts } from "./posthog-config";

type Client = Pick<PostHog, "captureImmediate" | "shutdown">;

export type ServerAnalyticsOptions = {
  /** One client per send: shutdown() ends it, so a serverless freeze can't strand a batch. */
  newClient: () => Client;
  /** Next's after(). Throws outside a request scope; then the send runs inline. */
  defer: (task: () => Promise<void>) => void;
};

export function createServerAnalytics(
  options: ServerAnalyticsOptions,
): Analytics {
  return {
    async capture(id, event, props) {
      const parsedId = distinctId.safeParse(id);
      const properties = parseAnalyticsEvent(event, props);
      if (!parsedId.success || !properties) {
        console.error(`Analytics event rejected: ${event}`);
        return;
      }
      const task = async () => {
        const client = options.newClient();
        try {
          await client.captureImmediate({
            distinctId: parsedId.data,
            event,
            properties,
          });
        } catch (cause) {
          console.error("PostHog send failed", cause);
        } finally {
          await client.shutdown().catch(() => {});
        }
      };
      try {
        options.defer(task);
      } catch {
        await task();
      }
    },
  };
}

export function posthogServerAnalytics(
  key: string,
  host: string | undefined,
): Analytics {
  const { api } = posthogHosts(host);
  return createServerAnalytics({
    newClient: () =>
      new PostHog(key, { host: api, flushAt: 1, flushInterval: 0 }),
    defer: after,
  });
}
