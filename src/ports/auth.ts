import type { Result } from "@/lib/result";

export const socialProviders = ["github"] as const;
export type SocialProvider = (typeof socialProviders)[number];

export type AuthSession = {
  userId: string;
  email: string;
  name: string;
};

export type Auth = {
  session(): Promise<AuthSession | null>;
  /** Emails a one-time sign-in link that lands on `callbackPath`. */
  sendMagicLink(email: string, callbackPath: string): Promise<Result<null>>;
  /** The provider's consent page. Err when the provider has no keys. */
  socialSignInUrl(
    provider: SocialProvider,
    callbackPath: string,
  ): Promise<Result<{ url: string }>>;
  /** Providers with keys set, so the UI shows only working buttons. */
  enabledProviders(): readonly SocialProvider[];
  signOut(): Promise<void>;
  /** Serves /api/auth/*. */
  handler(request: Request): Promise<Response>;
};
