"use client";

import { useMemo, type ReactNode } from "react";
import { createPostHogBrowserClient } from "@/adapters/posthog-browser";
import { AnalyticsContext } from "@/ports/analytics-client";

/** Client composition root: the one place app code picks a browser adapter. */
export function Providers({
  posthogKey,
  posthogHost,
  children,
}: {
  posthogKey: string | undefined;
  posthogHost: string | undefined;
  children: ReactNode;
}) {
  const client = useMemo(
    () =>
      posthogKey ? createPostHogBrowserClient(posthogKey, posthogHost) : null,
    [posthogKey, posthogHost],
  );
  if (!client) return children;
  return (
    <AnalyticsContext.Provider value={client}>
      {children}
    </AnalyticsContext.Provider>
  );
}
