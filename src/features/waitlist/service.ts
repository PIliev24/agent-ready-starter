import type { Db } from "@/db/client";
import { waitlistEntries } from "@/db/schema";
import { renderEmail, type EmailContent } from "@/lib/email-layout";
import { logWarn } from "@/lib/log";
import type { AllowEmail } from "@/lib/rate-limit";
import { ok, type Result } from "@/lib/result";
import type { Analytics } from "@/ports/analytics";
import type { Email } from "@/ports/email";
import type { JoinWaitlistInput, JoinWaitlistResult } from "./schema";

export type WaitlistDeps = {
  db: Db;
  email: Email;
  analytics: Analytics;
  allowEmail: AllowEmail;
};

/**
 * Adds the email once. A repeat signup is a success that sends nothing, so
 * the form cannot be used to spam an address or to learn who signed up.
 * Over the rate limit the signup is stored and answered as usual, unconfirmed.
 */
export async function joinWaitlist(
  deps: WaitlistDeps,
  input: JoinWaitlistInput,
  confirmation: Omit<EmailContent, "action">,
): Promise<Result<JoinWaitlistResult>> {
  const [row] = await deps.db
    .insert(waitlistEntries)
    .values({ email: input.email, source: input.source ?? null })
    .onConflictDoNothing({ target: waitlistEntries.email })
    .returning({ id: waitlistEntries.id });
  if (!row) return ok({ status: "already_joined" });

  if (await deps.allowEmail(input.email)) {
    const sent = await deps.email.send({
      to: input.email,
      kind: "waitlist_confirm",
      ...renderEmail(confirmation),
    });
    // The signup is stored either way. A lost confirmation is not worth an error.
    if (!sent.ok) logWarn("waitlist.confirmation_failed", { id: row.id });
  } else {
    logWarn("waitlist.confirmation_rate_limited", { id: row.id });
  }

  await deps.analytics.capture(row.id, "waitlist_joined", {
    source: input.source,
  });
  return ok({ status: "joined" });
}
