import { z } from "zod";

export const subscribeInput = z.object({
  endpoint: z.url().startsWith("https://"),
  p256dh: z.string().min(1).max(200),
  auth: z.string().min(1).max(100),
});

export const unsubscribeInput = z.object({ endpoint: z.url() });

export const noInput = z.object({});

export type SubscribeInput = z.output<typeof subscribeInput>;
