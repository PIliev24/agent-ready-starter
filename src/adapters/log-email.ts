import { ok } from "@/lib/result";
import type { Email } from "@/ports/email";

/** No email keys: log the message. The body can hold a sign-in link, so only a dev server prints it. */
export const logEmail: Email = {
  async send(message) {
    console.info(
      JSON.stringify({
        event: "email.skip",
        kind: message.kind,
        subject: message.subject,
        ...(process.env.NODE_ENV === "development"
          ? { to: message.to, text: message.text }
          : {}),
      }),
    );
    return ok({ id: "logged" });
  },
};
