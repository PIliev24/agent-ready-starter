import { Resend } from "resend";
import { err, ok } from "@/lib/result";
import type { Email } from "@/ports/email";

const EMAIL = /[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi;

export function resendEmail(apiKey: string, from: string): Email {
  const client = new Resend(apiKey);
  return {
    async send(message) {
      const result = await client.emails.send({
        from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
      if (result.error || !result.data) {
        // Resend's message can quote the recipient, so addresses never reach the logs.
        console.error(
          JSON.stringify({
            event: "email.resend_error",
            kind: message.kind,
            name: result.error?.name,
            message: result.error?.message?.replace(EMAIL, "<email>"),
          }),
        );
        return err("unexpected", "unexpected");
      }
      return ok({ id: result.data.id });
    },
  };
}
