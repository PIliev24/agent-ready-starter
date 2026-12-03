import "server-only";
import { z } from "zod";

/** Vercel and .env files hand blanks through as "". Treat them as unset. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    schema.optional(),
  );

const publicEnvSchema = z.object({
  /** PostHog project key. Public by design; unset turns analytics off. */
  NEXT_PUBLIC_POSTHOG_KEY: optional(z.string().trim()),
  NEXT_PUBLIC_POSTHOG_HOST: optional(z.url()),
  /** Sentry DSN. Public by design; unset turns error tracking off. */
  NEXT_PUBLIC_SENTRY_DSN: optional(z.url()),
  /** Web push (optional module). Unset keeps push on the log adapter. */
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: optional(z.string().min(1)),
});

/**
 * Every server variable. Only DATABASE_URL is required: each service whose
 * keys are missing falls back to a log, fake or disabled adapter in deps.ts.
 */
const serverEnvSchema = publicEnvSchema.extend({
  DATABASE_URL: z.url(),
  APP_URL: optional(z.url()),
  VERCEL_ENV: optional(z.enum(["production", "preview", "development"])),

  BETTER_AUTH_SECRET: optional(z.string().min(32)),
  GITHUB_CLIENT_ID: optional(z.string().min(1)),
  GITHUB_CLIENT_SECRET: optional(z.string().min(1)),

  RESEND_API_KEY: optional(z.string().startsWith("re_")),
  EMAIL_FROM: optional(z.string().min(3)),
  /** Local and e2e only: write each email as a JSON line to this file. */
  EMAIL_OUTBOX_FILE: optional(z.string().min(1)),

  STRIPE_SECRET_KEY: optional(z.string().regex(/^sk_(test|live)_/)),
  STRIPE_WEBHOOK_SECRET: optional(z.string().startsWith("whsec_")),
  STRIPE_PRICE_ID: optional(z.string().startsWith("price_")),

  STORAGE_DRIVER: optional(z.enum(["r2", "vercel-blob", "memory"])),
  R2_ACCOUNT_ID: optional(z.string().min(1)),
  R2_ACCESS_KEY_ID: optional(z.string().min(1)),
  R2_SECRET_ACCESS_KEY: optional(z.string().min(1)),
  R2_BUCKET: optional(z.string().min(1)),
  R2_PUBLIC_URL: optional(z.url()),
  BLOB_READ_WRITE_TOKEN: optional(z.string().min(1)),

  OPENROUTER_API_KEY: optional(z.string().min(1)),
  OPENROUTER_MODEL: optional(z.string().min(1)),

  CRON_SECRET: optional(z.string().min(16)),
  HEALTHCHECKS_PING_KEY: optional(z.string().min(1)),

  VAPID_PRIVATE_KEY: optional(z.string().min(1)),
  VAPID_SUBJECT: optional(z.string().min(3)),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedPublic: PublicEnv | undefined;
let cached: ServerEnv | undefined;

/** The browser-safe subset. Needs no secrets, so layouts can read it at build. */
export function publicEnv(): PublicEnv {
  cachedPublic ??= publicEnvSchema.parse(process.env);
  return cachedPublic;
}

/** Parsed on first use, not at import, so `next build` runs without secrets. */
export function serverEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse(process.env);
  return cached;
}

export { serverEnvSchema };
