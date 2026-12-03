import { z } from "zod";

/**
 * Every analytics event and its props. Props are strict: an unknown key
 * (an email pasted into a prop, say) rejects the event instead of sending it.
 * Add an event by adding its schema here.
 */
export const analyticsEvents = {
  waitlist_joined: z.strictObject({ source: z.string().max(40).optional() }),
  sign_in_requested: z.strictObject({
    method: z.enum(["magic_link", "github"]),
  }),
  note_created: z.strictObject({}),
  checkout_started: z.strictObject({}),
} as const;

export type AnalyticsEventName = keyof typeof analyticsEvents;
export type AnalyticsEventProps = {
  [E in AnalyticsEventName]: z.input<(typeof analyticsEvents)[E]>;
};

/** A user id or an anonymous id. Emails are rejected. */
export const distinctId = z
  .string()
  .min(1)
  .max(128)
  .refine((id) => !id.includes("@"));

export function parseAnalyticsEvent(
  event: AnalyticsEventName,
  props: unknown,
): Record<string, unknown> | null {
  const parsed = analyticsEvents[event].safeParse(props);
  return parsed.success ? parsed.data : null;
}
