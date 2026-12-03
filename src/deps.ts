import "server-only";
import { randomBytes } from "node:crypto";
import { getTranslations } from "next-intl/server";
import { betterAuthAdapter } from "@/adapters/better-auth";
import { readClientIp } from "@/adapters/client-ip";
import { disabledBilling } from "@/adapters/disabled-billing";
import { fakeLlm } from "@/adapters/fake-llm";
import { healthchecksCronMonitor } from "@/adapters/healthchecks";
import { logEmail } from "@/adapters/log-email";
import { logPush } from "@/adapters/log-push";
import { memoryStorage } from "@/adapters/memory-storage";
import { noopAnalytics } from "@/adapters/noop-analytics";
import { openRouterLlm } from "@/adapters/openrouter-llm";
import { outboxEmail } from "@/adapters/outbox-email";
import { posthogServerAnalytics } from "@/adapters/posthog-server";
import { r2Storage } from "@/adapters/r2-storage";
import { resendEmail } from "@/adapters/resend-email";
import { sentryErrorReporter } from "@/adapters/sentry-server";
import { stripeBilling } from "@/adapters/stripe-billing";
import { systemClock } from "@/adapters/system-clock";
import { vercelBlobStorage } from "@/adapters/vercel-blob-storage";
import { webPushAdapter } from "@/adapters/web-push";
import { countRateHit, createDb, type Db } from "@/db/client";
import { account, session, user, verification } from "@/db/schema";
import { createAction, createAuthedAction } from "@/lib/action";
import { appUrl } from "@/lib/app-url";
import { brand } from "@/lib/brand";
import { renderEmail } from "@/lib/email-layout";
import { serverEnv, type ServerEnv } from "@/lib/env";
import { createAllowEmail, type AllowEmail } from "@/lib/rate-limit";
import type { Analytics } from "@/ports/analytics";
import type { Auth } from "@/ports/auth";
import type { Billing } from "@/ports/billing";
import type { Clock } from "@/ports/clock";
import type { CronMonitor } from "@/ports/cron-monitor";
import type { Email } from "@/ports/email";
import type { ErrorReporter } from "@/ports/error-reporter";
import type { Llm } from "@/ports/llm";
import type { Push } from "@/ports/push";
import type { Storage } from "@/ports/storage";

export type Deps = {
  db: Db;
  clock: Clock;
  email: Email;
  analytics: Analytics;
  auth: Auth;
  billing: Billing;
  storage: Storage;
  llm: Llm;
  push: Push;
  monitorCron: CronMonitor;
  errors: ErrorReporter;
  /** Call before each email a visitor can trigger. False means send nothing. */
  allowEmail: AllowEmail;
  /** Which adapter backs each port. /api/health reports it. */
  adapters: Record<string, string>;
};

/**
 * The composition root: the one place that reads keys and picks adapters.
 * Every service with missing keys gets a log, fake, memory or disabled
 * adapter, so the app runs locally with only DATABASE_URL.
 */
function createDeps(env: ServerEnv): Deps {
  const db = createDb(env.DATABASE_URL);
  const url = appUrl();
  const adapters: Record<string, string> = {};
  const pick = <T>(port: string, name: string, adapter: T): T => {
    adapters[port] = name;
    return adapter;
  };

  const email =
    env.RESEND_API_KEY && env.EMAIL_FROM
      ? pick("email", "resend", resendEmail(env.RESEND_API_KEY, env.EMAIL_FROM))
      : env.EMAIL_OUTBOX_FILE
        ? pick("email", "outbox", outboxEmail(env.EMAIL_OUTBOX_FILE))
        : pick("email", "log", logEmail);

  const auth = pick(
    "auth",
    "better-auth",
    betterAuthAdapter({
      db,
      schema: { user, session, account, verification },
      secret: authSecret(env),
      baseURL: url,
      trustedOrigins: [process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]
        .filter((host): host is string => Boolean(host))
        .map((host) => `https://${host}`),
      github:
        env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
          ? {
              clientId: env.GITHUB_CLIENT_ID,
              clientSecret: env.GITHUB_CLIENT_SECRET,
            }
          : null,
      async sendMagicLink(to, link) {
        const t = await getTranslations({
          locale: brand.locale,
          namespace: "Email.magicLink",
        });
        const result = await email.send({
          to,
          kind: "magic_link",
          ...renderEmail({
            subject: t("subject"),
            heading: t("heading"),
            paragraphs: [t("body")],
            action: { label: t("action"), url: link },
          }),
        });
        if (!result.ok) throw new Error("magic link email failed");
      },
    }),
  );

  const billing =
    env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PRICE_ID
      ? pick(
          "billing",
          "stripe",
          stripeBilling({
            secretKey: env.STRIPE_SECRET_KEY,
            webhookSecret: env.STRIPE_WEBHOOK_SECRET,
            priceId: env.STRIPE_PRICE_ID,
          }),
        )
      : pick("billing", "disabled", disabledBilling);

  const r2 =
    env.R2_ACCOUNT_ID &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY &&
    env.R2_BUCKET
      ? {
          accountId: env.R2_ACCOUNT_ID,
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
          bucket: env.R2_BUCKET,
          publicUrl: env.R2_PUBLIC_URL,
        }
      : null;
  const driver =
    env.STORAGE_DRIVER ??
    (r2 ? "r2" : env.BLOB_READ_WRITE_TOKEN ? "vercel-blob" : "memory");
  const storage =
    driver === "r2" && r2
      ? pick("storage", "r2", r2Storage(r2))
      : driver === "vercel-blob" && env.BLOB_READ_WRITE_TOKEN
        ? pick(
            "storage",
            "vercel-blob",
            vercelBlobStorage(env.BLOB_READ_WRITE_TOKEN),
          )
        : pick("storage", "memory", memoryStorage());

  const llm = env.OPENROUTER_API_KEY
    ? pick(
        "llm",
        "openrouter",
        openRouterLlm({
          apiKey: env.OPENROUTER_API_KEY,
          model: env.OPENROUTER_MODEL ?? "openrouter/auto",
          appUrl: url,
        }),
      )
    : pick("llm", "fake", fakeLlm);

  const push =
    env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
    env.VAPID_PRIVATE_KEY &&
    env.VAPID_SUBJECT
      ? pick(
          "push",
          "web-push",
          webPushAdapter({
            publicKey: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY,
            subject: env.VAPID_SUBJECT,
          }),
        )
      : pick("push", "log", logPush);

  const monitorCron: CronMonitor = env.HEALTHCHECKS_PING_KEY
    ? pick(
        "cron",
        "healthchecks",
        healthchecksCronMonitor({
          pingKey: env.HEALTHCHECKS_PING_KEY,
          // A Preview pings <job>-preview, so it never touches production checks.
          slugSuffix:
            (env.VERCEL_ENV ?? "development") === "production"
              ? ""
              : `-${env.VERCEL_ENV ?? "development"}`,
        }),
      )
    : pick("cron", "unmonitored", (_job, run) => run());

  return {
    db,
    clock: systemClock,
    email,
    analytics: env.NEXT_PUBLIC_POSTHOG_KEY
      ? pick(
          "analytics",
          "posthog",
          posthogServerAnalytics(
            env.NEXT_PUBLIC_POSTHOG_KEY,
            env.NEXT_PUBLIC_POSTHOG_HOST,
          ),
        )
      : pick("analytics", "noop", noopAnalytics),
    auth,
    billing,
    storage,
    llm,
    push,
    monitorCron,
    errors: pick(
      "errors",
      env.NEXT_PUBLIC_SENTRY_DSN ? "sentry" : "off",
      sentryErrorReporter,
    ),
    allowEmail: createAllowEmail({
      count: (key, windowStart) => countRateHit(db, key, windowStart),
      clientIp: readClientIp,
      now: () => systemClock.now(),
    }),
    adapters,
  };
}

/** Production refuses to start without a secret. Elsewhere each process makes its own. */
function authSecret(env: ServerEnv): string {
  if (env.BETTER_AUTH_SECRET) return env.BETTER_AUTH_SECRET;
  if (env.VERCEL_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET is required in production");
  }
  return randomBytes(32).toString("base64url");
}

let deps: Deps | undefined;

export function getDeps(): Deps {
  deps ??= createDeps(serverEnv());
  return deps;
}

/** Outside getDeps, so an error thrown while building deps is reported too. */
async function report(event: string, cause: unknown): Promise<void> {
  try {
    await sentryErrorReporter.capture(event, cause);
  } catch {}
}

export const action = createAction(getDeps, report);

export const authedAction = createAuthedAction(
  getDeps,
  async () => (await getDeps().auth.session())?.userId ?? null,
  report,
);
