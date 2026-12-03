import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect } from "@playwright/test";

/** Where the outbox email adapter writes during e2e. See playwright.config.ts. */
export const OUTBOX_FILE = resolve("e2e/.outbox/outbox.jsonl");

type Sent = { to: string; kind: string; subject: string; text: string };

function read(): Sent[] {
  try {
    return readFileSync(OUTBOX_FILE, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Sent);
  } catch {
    return [];
  }
}

/** The emails of one kind sent to `to`, waiting for at least `count`. */
export async function emailsTo(
  to: string,
  kind: string,
  count = 1,
): Promise<Sent[]> {
  let found: Sent[] = [];
  await expect
    .poll(() => {
      found = read().filter((m) => m.to === to && m.kind === kind);
      return found.length;
    })
    .toBeGreaterThanOrEqual(count);
  return found;
}

export function linkIn(email: Sent): string {
  const url = /https?:\/\/\S+/.exec(email.text)?.[0];
  if (!url) throw new Error(`No link in "${email.subject}"`);
  return url;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}
