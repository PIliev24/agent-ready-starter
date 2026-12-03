import { afterEach, describe, expect, it, vi } from "vitest";
import { countRateHit } from "@/db/client";
import { createAction } from "@/lib/action";
import { createAllowEmail } from "@/lib/rate-limit";
import { ok } from "@/lib/result";
import type { Auth } from "@/ports/auth";
import { createTestDb } from "../../../tests/pglite-db";

const deps = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock("@/deps", () => ({ action: createAction(() => deps.current) }));

const { signInWithEmailAction } = await import("./actions");

afterEach(() => vi.restoreAllMocks());

describe("signInWithEmailAction", () => {
  it("sends no email on the 6th request for one address in an hour, and answers the same", async () => {
    const db = await createTestDb();
    const sent: string[] = [];
    const auth = {
      sendMagicLink: async (email: string) => {
        sent.push(email);
        return ok(null);
      },
    } as Pick<Auth, "sendMagicLink"> as Auth;
    deps.current = {
      auth,
      allowEmail: createAllowEmail({
        count: (key, windowStart) => countRateHit(db, key, windowStart),
        clientIp: async () => "203.0.113.9",
        now: () => new Date("2030-01-10T10:00:00Z"),
      }),
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const results = [];
    for (let i = 0; i < 6; i++) {
      const form = new FormData();
      form.set("email", "Ada@Example.com");
      results.push(await signInWithEmailAction(null, form));
    }

    expect(results).toEqual(Array(6).fill({ ok: true, data: null }));
    expect(sent).toEqual(Array(5).fill("ada@example.com"));
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "auth.magic_link_rate_limited",
    );
    expect(String(warn.mock.calls[0]?.[0])).not.toContain("ada@");
  });
});
