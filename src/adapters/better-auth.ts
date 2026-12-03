import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { headers } from "next/headers";
import { logWarn } from "@/lib/log";
import { err, ok } from "@/lib/result";
import type { Auth, SocialProvider } from "@/ports/auth";

export type BetterAuthConfig = {
  /** A Drizzle database. Typed loosely so this adapter never imports src/db. */
  db: Parameters<typeof drizzleAdapter>[0];
  /** The user, session, account and verification tables from src/db/schema. */
  schema: Record<string, unknown>;
  secret: string;
  baseURL: string;
  /** Extra origins allowed to call the auth API, such as Vercel branch URLs. */
  trustedOrigins: string[];
  github: { clientId: string; clientSecret: string } | null;
  sendMagicLink(email: string, url: string): Promise<void>;
};

export function betterAuthAdapter(config: BetterAuthConfig): Auth {
  const auth = betterAuth({
    secret: config.secret,
    baseURL: config.baseURL,
    basePath: "/api/auth",
    trustedOrigins: config.trustedOrigins,
    database: drizzleAdapter(config.db, {
      provider: "pg",
      schema: config.schema,
    }),
    socialProviders: config.github ? { github: config.github } : {},
    // signInWithEmailAction is the only way to request a link, so its rate limit covers every send.
    disabledPaths: ["/sign-in/magic-link"],
    telemetry: { enabled: false },
    plugins: [
      magicLink({
        // Only a hash reaches the database, so a leaked row cannot sign anyone in.
        storeToken: "hashed",
        sendMagicLink: ({ email, url }) => config.sendMagicLink(email, url),
      }),
      // Last, so cookies set by server-side calls reach the browser.
      nextCookies(),
    ],
  });

  const providers: SocialProvider[] = config.github ? ["github"] : [];

  return {
    async session() {
      const result = await auth.api.getSession({ headers: await headers() });
      if (!result) return null;
      return {
        userId: result.user.id,
        email: result.user.email,
        name: result.user.name,
      };
    },
    async sendMagicLink(email, callbackPath) {
      try {
        await auth.api.signInMagicLink({
          body: { email, callbackURL: callbackPath },
          headers: await headers(),
        });
        return ok(null);
      } catch (cause) {
        logWarn("auth.magic_link_failed", {
          error: cause instanceof Error ? cause.name : "unknown",
        });
        return err("unexpected", "unexpected");
      }
    },
    async socialSignInUrl(provider, callbackPath) {
      if (!providers.includes(provider)) {
        return err("unavailable", "providerDisabled");
      }
      const result = await auth.api.signInSocial({
        body: { provider, callbackURL: callbackPath, disableRedirect: true },
        headers: await headers(),
      });
      return result.url
        ? ok({ url: result.url })
        : err("unexpected", "unexpected");
    },
    enabledProviders: () => providers,
    async signOut() {
      await auth.api.signOut({ headers: await headers() });
    },
    handler: (request) => auth.handler(request),
  };
}
