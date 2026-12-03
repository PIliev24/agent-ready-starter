/**
 * What may reach the logs about a thrown value. Drizzle puts bound params in
 * its message and Postgres echoes key values in `detail`, so both carry
 * emails and password hashes; neither survives.
 */
export type LoggedError = {
  name: string;
  message: string;
  code?: string;
  constraint?: string;
  table?: string;
  stack?: string;
  cause?: LoggedError;
};

const PG_FIELDS = ["code", "constraint", "table"] as const;

export function loggableError(value: unknown, depth = 0): LoggedError {
  if (!(value instanceof Error)) {
    return { name: typeof value, message: "non-error thrown" };
  }
  const out: LoggedError = {
    name: value.name,
    message: value.message.split("\nparams:")[0] ?? "",
  };
  for (const field of PG_FIELDS) {
    const v = (value as unknown as Record<string, unknown>)[field];
    if (typeof v === "string") out[field] = v;
  }
  const frames = value.stack
    ?.split("\n")
    .filter((l) => l.startsWith("    at "));
  if (frames?.length) out.stack = frames.join("\n");
  if (value.cause !== undefined && depth < 2) {
    out.cause = loggableError(value.cause, depth + 1);
  }
  return out;
}

export function logError(
  event: string,
  cause: unknown,
  context: Record<string, string | number | boolean> = {},
): void {
  console.error(
    JSON.stringify({ event, ...context, error: loggableError(cause) }),
  );
}

export function logInfo(
  event: string,
  context: Record<string, string | number | boolean> = {},
): void {
  console.info(JSON.stringify({ event, ...context }));
}

export function logWarn(
  event: string,
  context: Record<string, string | number | boolean> = {},
): void {
  console.warn(JSON.stringify({ event, ...context }));
}
