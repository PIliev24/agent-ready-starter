import * as Sentry from "@sentry/nextjs";
import { browserIgnoreErrors, sentryOptions } from "./sentry-options";

/** Errors only: no Replay, no tracing, no session pings. */
export function initBrowserSentry(): void {
  Sentry.init({
    ...sentryOptions(
      process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined,
      process.env.NEXT_PUBLIC_VERCEL_ENV ?? "development",
    ),
    ignoreErrors: browserIgnoreErrors,
    integrations: (defaults) =>
      defaults.filter((i) => i.name !== "BrowserSession"),
  });
}

/** For error.tsx and global-error.tsx, which catch render errors first. */
export function captureRenderError(error: Error & { digest?: string }): void {
  Sentry.captureException(error);
}
