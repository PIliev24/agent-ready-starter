import type { Analytics } from "@/ports/analytics";

export const noopAnalytics: Analytics = { capture: async () => {} };
