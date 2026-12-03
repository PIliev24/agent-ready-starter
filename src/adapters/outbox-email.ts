import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { ok } from "@/lib/result";
import type { Email } from "@/ports/email";

/**
 * Local and e2e only: appends each message as one JSON line, so a test can
 * read the sign-in link a real inbox would get. deps.ts never picks it when
 * Resend is configured.
 */
export function outboxEmail(file: string): Email {
  return {
    async send(message) {
      await mkdir(dirname(file), { recursive: true });
      await appendFile(
        file,
        `${JSON.stringify({ ...message, sentAt: new Date().toISOString() })}\n`,
      );
      return ok({ id: "outbox" });
    },
  };
}
