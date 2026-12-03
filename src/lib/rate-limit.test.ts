import { describe, expect, it } from "vitest";
import { countRateHit } from "@/db/client";
import { rateLimitHits } from "@/db/schema";
import { createTestDb } from "../../tests/pglite-db";
import {
  clientIpFrom,
  createAllowEmail,
  EMAIL_LIMIT_WINDOW_MS,
  MAX_EMAILS_PER_ADDRESS,
  MAX_EMAILS_PER_IP,
} from "./rate-limit";

const start = new Date("2030-01-10T10:00:00Z");

async function limiter(ip: string | null = "203.0.113.9") {
  const db = await createTestDb();
  let now = start;
  let clientIp = ip;
  const allowEmail = createAllowEmail({
    count: (key, windowStart) => countRateHit(db, key, windowStart),
    clientIp: async () => clientIp,
    now: () => now,
  });
  return {
    db,
    allowEmail,
    advance: (ms: number) => (now = new Date(now.getTime() + ms)),
    fromIp: (next: string | null) => (clientIp = next),
  };
}

async function attempts(allow: (to: string) => Promise<boolean>, to: string[]) {
  const out: boolean[] = [];
  for (const address of to) out.push(await allow(address));
  return out;
}

const repeat = (n: number, to: string) => Array.from({ length: n }, () => to);
const distinct = (n: number) =>
  Array.from({ length: n }, (_, i) => `user${i}@example.com`);

describe("createAllowEmail", () => {
  it("allows 5 emails to one address per hour and refuses the 6th", async () => {
    const { allowEmail } = await limiter();
    expect(MAX_EMAILS_PER_ADDRESS).toBe(5);
    expect(await attempts(allowEmail, repeat(6, "ada@example.com"))).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(await allowEmail("grace@example.com")).toBe(true);
  });

  it("allows 20 emails from one IP per hour and refuses the 21st", async () => {
    const { allowEmail, fromIp } = await limiter();
    expect(MAX_EMAILS_PER_IP).toBe(20);
    const results = await attempts(allowEmail, distinct(21));
    expect(results.filter(Boolean)).toHaveLength(20);
    expect(results.at(-1)).toBe(false);
    fromIp("198.51.100.7");
    expect(await allowEmail("someone-else@example.com")).toBe(true);
  });

  it("limits by address alone when no IP is known", async () => {
    const { allowEmail } = await limiter(null);
    expect((await attempts(allowEmail, distinct(30))).every(Boolean)).toBe(
      true,
    );
    expect(await attempts(allowEmail, repeat(6, "ada@example.com"))).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  it("starts over in the next hourly window", async () => {
    const { allowEmail, advance } = await limiter();
    await attempts(allowEmail, repeat(6, "ada@example.com"));
    advance(EMAIL_LIMIT_WINDOW_MS);
    expect(await allowEmail("ada@example.com")).toBe(true);
  });

  it("stores neither the address nor the IP", async () => {
    const { db, allowEmail } = await limiter();
    await allowEmail("ada@example.com");
    const keys = (await db.select().from(rateLimitHits)).map((r) => r.key);
    expect(keys).toHaveLength(2);
    expect(keys.join(" ")).not.toMatch(/ada@example\.com|203\.0\.113\.9/);
  });
});

describe("clientIpFrom", () => {
  it.each([
    [
      { "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.1.1.1" },
      "203.0.113.9",
    ],
    [{ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }, "203.0.113.9"],
    [{}, null],
  ])("%o -> %s", (headers, expected) => {
    expect(clientIpFrom(new Headers(headers))).toBe(expected);
  });
});
