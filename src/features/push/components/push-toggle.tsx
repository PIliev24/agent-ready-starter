"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  sendTestPushAction,
  subscribePushAction,
  unsubscribePushAction,
} from "../actions";

type State = "unsupported" | "off" | "on" | "denied";

function urlBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4))
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js");
}

async function currentState(): Promise<State> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const subscription = await (
    await registration()
  ).pushManager.getSubscription();
  return subscription ? "on" : "off";
}

/** Optional module. Renders nothing until VAPID keys are configured. */
export function PushToggle({ vapidPublicKey }: { vapidPublicKey?: string }) {
  const t = useTranslations("Push");
  const [state, setState] = useState<State>("off");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (vapidPublicKey) void currentState().then(setState);
  }, [vapidPublicKey]);

  if (!vapidPublicKey) return null;
  if (state === "unsupported" || state === "denied") {
    return <p className="text-body-s text-muted-foreground">{t(state)}</p>;
  }

  function turnOn(key: string) {
    startTransition(async () => {
      const reg = await registration();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToBytes(key),
      });
      const json = sub.toJSON();
      const result = await subscribePushAction(null, {
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
      });
      setState(result.ok ? "on" : "off");
    });
  }

  function turnOff() {
    startTransition(async () => {
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) {
        await unsubscribePushAction(null, { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setState("off");
    });
  }

  return (
    <div className="flex gap-2">
      {state === "on" ? (
        <>
          <Button variant="outline" onClick={turnOff} disabled={pending}>
            {t("turnOff")}
          </Button>
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await sendTestPushAction(null, {});
              })
            }
          >
            {t("sendTest")}
          </Button>
        </>
      ) : (
        <Button onClick={() => turnOn(vapidPublicKey)} disabled={pending}>
          {t("turnOn")}
        </Button>
      )}
    </div>
  );
}
