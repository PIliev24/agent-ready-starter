import posthog from "posthog-js";
import { distinctId, parseAnalyticsEvent } from "@/lib/analytics-events";
import type { AnalyticsClient } from "@/ports/analytics-client";
import { POSTHOG_PROXY_PATH, posthogHosts } from "./posthog-config";

/**
 * Cookieless by default: memory persistence stores nothing in the browser,
 * so no consent banner is needed. Switch persistence on only together with a
 * consent flow (see AGENTS.md, Analytics).
 */
export function createPostHogBrowserClient(
  key: string,
  host?: string,
): AnalyticsClient {
  let started = false;
  function start() {
    if (started) return;
    posthog.init(key, {
      api_host: POSTHOG_PROXY_PATH,
      ui_host: posthogHosts(host).ui,
      persistence: "memory",
      person_profiles: "identified_only",
      capture_pageview: "history_change",
      autocapture: false,
      disable_session_recording: true,
      respect_dnt: true,
    });
    started = true;
  }
  return {
    track(event, props) {
      const properties = parseAnalyticsEvent(event, props);
      if (!properties) {
        console.error(`Analytics event rejected: ${event}`);
        return;
      }
      start();
      posthog.capture(event, properties);
    },
    identify(userId) {
      if (!distinctId.safeParse(userId).success) return;
      start();
      posthog.identify(userId);
    },
    reset() {
      if (started) posthog.reset();
    },
  };
}
