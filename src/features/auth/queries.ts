import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getDeps } from "@/deps";
import type { AuthSession, SocialProvider } from "@/ports/auth";

/** Reads cookies, so every page that calls it renders per request, never at build. */
export async function currentSession(): Promise<AuthSession | null> {
  await connection();
  return getDeps().auth.session();
}

/** For pages behind sign-in: the session, or a redirect that comes back here. */
export async function requireSession(path: string): Promise<AuthSession> {
  const session = await currentSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(path)}`);
  return session;
}

export function enabledProviders(): readonly SocialProvider[] {
  return getDeps().auth.enabledProviders();
}

export function authHandler(request: Request): Promise<Response> {
  return getDeps().auth.handler(request);
}
