// Optional module: web push. Delete with src/features/push (see its README.md).

export type PushSubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type PushMessage = { title: string; body: string; url: string };

export type PushSendStatus = "sent" | "skipped" | "gone";

export type Push = {
  enabled: boolean;
  send(
    subscription: PushSubscriptionInput,
    message: PushMessage,
  ): Promise<PushSendStatus>;
};
