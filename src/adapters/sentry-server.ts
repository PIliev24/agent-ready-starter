import * as Sentry from "@sentry/nextjs";
import { publicEnv } from "@/lib/env";
import { loggableError, type LoggedError } from "@/lib/log";
import type { ErrorReporter } from "@/ports/error-reporter";
import { sentryOptions } from "./sentry-options";

const FLUSH_MS = 2000;

/** Server and edge. Unset DSN leaves Sentry off and every call a no-op. */
export function initServerSentry(): void {
  Sentry.init(
    sentryOptions(
      publicEnv().NEXT_PUBLIC_SENTRY_DSN,
      process.env.VERCEL_ENV ?? "development",
    ),
  );
}

export const onRequestError = Sentry.captureRequestError;

/** Built from the scrubbed record, so the raw cause never reaches the SDK. */
function rebuilt(record: LoggedError): Error {
  const error = new Error(
    record.message,
    record.cause ? { cause: rebuilt(record.cause) } : undefined,
  );
  error.name = record.name;
  error.stack = `${record.name}: ${record.message}\n${record.stack ?? ""}`;
  return error;
}

export const sentryErrorReporter: ErrorReporter = {
  async capture(event, cause, subject = {}) {
    const record = loggableError(cause);
    Sentry.withScope((scope) => {
      scope.setTag("event", event);
      if (subject.userId) scope.setUser({ id: subject.userId });
      Sentry.captureException(rebuilt(record));
    });
    await Sentry.flush(FLUSH_MS);
  },
};
