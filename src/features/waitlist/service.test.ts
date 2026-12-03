import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { waitlistEntries } from "@/db/schema";
import { err, ok } from "@/lib/result";
import type { Email, EmailMessage } from "@/ports/email";
import { createTestDb } from "../../../tests/pglite-db";
import { joinWaitlist } from "./service";

const copy = { subject: "You're in", heading: "Thanks", paragraphs: ["Soon."] };

function inbox() {
  const sent: EmailMessage[] = [];
  const email: Email = {
    send: async (message) => {
      sent.push(message);
      return ok({ id: "1" });
    },
  };
  return { sent, email };
}

const analytics = { capture: vi.fn(async () => {}) };
const allowEmail = async () => true;

describe("joinWaitlist", () => {
  it("stores the email and sends one confirmation", async () => {
    const db = await createTestDb();
    const { sent, email } = inbox();

    const result = await joinWaitlist(
      { db, email, analytics, allowEmail },
      { email: "ada@example.com", source: "home" },
      copy,
    );

    expect(result).toEqual({ ok: true, data: { status: "joined" } });
    expect(sent).toMatchObject([
      { to: "ada@example.com", kind: "waitlist_confirm", subject: "You're in" },
    ]);
    const rows = await db
      .select()
      .from(waitlistEntries)
      .where(eq(waitlistEntries.email, "ada@example.com"));
    expect(rows).toMatchObject([{ source: "home" }]);
  });

  it("treats a repeat signup as success and sends nothing more", async () => {
    const db = await createTestDb();
    const { sent, email } = inbox();
    const deps = { db, email, analytics, allowEmail };

    await joinWaitlist(deps, { email: "ada@example.com" }, copy);
    const again = await joinWaitlist(deps, { email: "ada@example.com" }, copy);

    expect(again).toEqual({ ok: true, data: { status: "already_joined" } });
    expect(sent).toHaveLength(1);
  });

  it("over the rate limit, stores the signup and answers as usual but sends nothing", async () => {
    const db = await createTestDb();
    const { sent, email } = inbox();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await joinWaitlist(
      { db, email, analytics, allowEmail: async () => false },
      { email: "ada@example.com" },
      copy,
    );

    expect(result).toEqual({ ok: true, data: { status: "joined" } });
    expect(sent).toEqual([]);
    expect(await db.select().from(waitlistEntries)).toHaveLength(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "waitlist.confirmation_rate_limited",
    );
  });

  it("keeps the signup when the confirmation email fails", async () => {
    const db = await createTestDb();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const email: Email = { send: async () => err("unexpected", "unexpected") };

    const result = await joinWaitlist(
      { db, email, analytics, allowEmail },
      { email: "ada@example.com" },
      copy,
    );

    expect(result.ok).toBe(true);
    expect(await db.select().from(waitlistEntries)).toHaveLength(1);
  });
});
