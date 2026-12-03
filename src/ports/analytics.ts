import type {
  AnalyticsEventName,
  AnalyticsEventProps,
} from "@/lib/analytics-events";

export type { AnalyticsEventName, AnalyticsEventProps };

/** Server-side product analytics. `distinctId` is a user id, never an email. */
export type Analytics = {
  capture<E extends AnalyticsEventName>(
    distinctId: string,
    event: E,
    props: AnalyticsEventProps[E],
  ): Promise<void>;
};
