import { createHash } from "node:crypto";

export const EMAIL_LIMIT_WINDOW_MS = 60 * 60 * 1000;
/** Emails one address may receive per window. */
export const MAX_EMAILS_PER_ADDRESS = 5;
/** Emails one client IP may trigger per window. Looser, as a carrier NAT puts many people behind one IP. */
export const MAX_EMAILS_PER_IP = 20;

/** Adds one hit to the counter for `key` in the window starting at `windowStart`, and resolves to its new count. */
export type RateCounter = (key: string, windowStart: Date) => Promise<number>;

/** Counts one email to `to` and resolves to false when that passes a limit. */
export type AllowEmail = (to: string) => Promise<boolean>;

export function createAllowEmail(options: {
  count: RateCounter;
  clientIp: () => Promise<string | null>;
  now: () => Date;
}): AllowEmail {
  return async (to) => {
    const now = options.now().getTime();
    const windowStart = new Date(
      Math.floor(now / EMAIL_LIMIT_WINDOW_MS) * EMAIL_LIMIT_WINDOW_MS,
    );
    const ip = await options.clientIp();
    const rules = [
      { key: bucketKey("email", to), max: MAX_EMAILS_PER_ADDRESS },
      ...(ip ? [{ key: bucketKey("ip", ip), max: MAX_EMAILS_PER_IP }] : []),
    ];
    // Every rule counts the hit, so hammering one address also spends the IP's budget.
    const within = await Promise.all(
      rules.map(
        async (rule) =>
          (await options.count(rule.key, windowStart)) <= rule.max,
      ),
    );
    return within.every(Boolean);
  };
}

/** The stored key hashes the address or IP, so the table holds neither. */
function bucketKey(kind: "email" | "ip", value: string): string {
  return `${kind}:${createHash("sha256").update(value).digest("base64url")}`;
}

/** The caller's IP as the platform proxy reports it. Vercel sets both headers. */
export function clientIpFrom(headers: {
  get(name: string): string | null;
}): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}
