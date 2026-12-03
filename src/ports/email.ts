import type { Result } from "@/lib/result";

export const emailKinds = ["magic_link", "waitlist_confirm"] as const;
export type EmailKind = (typeof emailKinds)[number];

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  kind: EmailKind;
};

export type Email = {
  send(message: EmailMessage): Promise<Result<{ id: string }>>;
};
