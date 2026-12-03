import { createContext, useContext } from "react";
import type {
  AnalyticsEventName,
  AnalyticsEventProps,
} from "@/lib/analytics-events";

/** Browser analytics. Without a provider every call is dropped. */
export type AnalyticsClient = {
  track<E extends AnalyticsEventName>(
    event: E,
    props: AnalyticsEventProps[E],
  ): void;
  /** After sign-in: links this browser's events to the user id. */
  identify(userId: string): void;
  /** On sign-out. */
  reset(): void;
};

const off: AnalyticsClient = {
  track: () => {},
  identify: () => {},
  reset: () => {},
};

/** The injection point lives with the port, so any feature hook can read it. */
export const AnalyticsContext = createContext<AnalyticsClient>(off);

export function useAnalytics(): AnalyticsClient {
  return useContext(AnalyticsContext);
}
