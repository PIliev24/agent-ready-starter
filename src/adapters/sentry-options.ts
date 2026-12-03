import type { Breadcrumb, Event } from "@sentry/nextjs";

/**
 * Error reports carry ids, never user data. The SDK may collect nothing on
 * its own: no IP, cookies, headers, bodies, query strings, local variables,
 * source lines or query params.
 */
const collectNothing = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 0,
};

// Drizzle appends bound values after "\nparams:"; Postgres repeats key
// values in `detail`. Emails are masked wherever they land.
const DROPPED_KEYS = new Set(["params", "detail"]);
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi;

function scrubString(value: string): string {
  return (value.split("\nparams:")[0] ?? "").replace(EMAIL, "[email]");
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubString(value);
  if (value === null || typeof value !== "object" || depth > 24) return value;
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (!DROPPED_KEYS.has(key)) out[key] = scrubValue(v, depth + 1);
  }
  return out;
}

function withoutQuery(url: unknown): unknown {
  return typeof url === "string" ? url.split(/[?#]/)[0] : url;
}

export function scrubEvent<E extends Event>(event: E): E {
  const out = scrubValue(event, 0) as E;
  const id = event.user?.id;
  out.user = id === undefined ? undefined : { id: String(id) };
  if (out.request) {
    out.request = {
      url: withoutQuery(out.request.url) as string | undefined,
      method: out.request.method,
    };
  }
  return out;
}

/** Console lines can hold a raw error; URLs can hold a sign-in token. */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category === "console") return null;
  const out = scrubValue(crumb, 0) as Breadcrumb;
  if (out.data) {
    for (const key of ["url", "from", "to"]) {
      if (key in out.data) out.data[key] = withoutQuery(out.data[key]);
    }
  }
  return out;
}

/**
 * Browser noise that never points at a bug. A view transition aborted by a
 * resize or navigation rejects with this InvalidStateError. Strings match as
 * substrings.
 */
export const browserIgnoreErrors = [
  "Transition was aborted because of invalid state",
];

export function sentryOptions(dsn: string | undefined, environment: string) {
  return {
    dsn,
    enabled: Boolean(dsn),
    environment,
    dataCollection: collectNothing,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
