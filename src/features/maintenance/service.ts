import { lt, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rateLimitHits, session, verification } from "@/db/schema";
import { EMAIL_LIMIT_WINDOW_MS } from "@/lib/rate-limit";
import type { CleanupCounts } from "./schema";

/** Deletes expired sessions, sign-in tokens and ended rate-limit windows. Safe to run twice. */
export async function purgeExpired(db: Db, now: Date): Promise<CleanupCounts> {
  const sessions = await db
    .delete(session)
    .where(lt(session.expiresAt, now))
    .returning({ id: session.id });
  const verifications = await db
    .delete(verification)
    .where(lt(verification.expiresAt, now))
    .returning({ id: verification.id });
  const endedWindowStart = new Date(now.getTime() - EMAIL_LIMIT_WINDOW_MS);
  const rateLimitWindows = await db
    .delete(rateLimitHits)
    .where(lte(rateLimitHits.windowStart, endedWindowStart))
    .returning({ key: rateLimitHits.key });
  return {
    sessions: sessions.length,
    verifications: verifications.length,
    rateLimitWindows: rateLimitWindows.length,
  };
}
