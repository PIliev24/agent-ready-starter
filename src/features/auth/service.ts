import { logWarn } from "@/lib/log";
import type { AllowEmail } from "@/lib/rate-limit";
import { ok, type Result } from "@/lib/result";
import type { Auth, SocialProvider } from "@/ports/auth";

const DEFAULT_PATH = "/notes";

/**
 * Only a same-site path may follow sign-in. "//evil.example" and absolute
 * URLs would turn the sign-in link into an open redirect.
 */
export function safeCallbackPath(next: string | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return DEFAULT_PATH;
  }
  if (next.includes("\\") || /[\u0000-\u001f]/.test(next)) return DEFAULT_PATH;
  return next;
}

/** Over the rate limit it sends nothing and answers as if it had, so a caller learns nothing. */
export async function requestMagicLink(
  deps: { auth: Auth; allowEmail: AllowEmail },
  input: { email: string; next?: string },
): Promise<Result<null>> {
  if (!(await deps.allowEmail(input.email))) {
    logWarn("auth.magic_link_rate_limited");
    return ok(null);
  }
  return deps.auth.sendMagicLink(input.email, safeCallbackPath(input.next));
}

export function socialSignInUrl(
  deps: { auth: Auth },
  input: { provider: SocialProvider; next?: string },
): Promise<Result<{ url: string }>> {
  return deps.auth.socialSignInUrl(
    input.provider,
    safeCallbackPath(input.next),
  );
}
