"use server";

import { getTranslations } from "next-intl/server";
import { authedAction } from "@/deps";
import { noInput, subscribeInput, unsubscribeInput } from "./schema";
import {
  notifyUser,
  removePushSubscription,
  savePushSubscription,
} from "./service";

export const subscribePushAction = authedAction(
  subscribeInput,
  (deps, input, userId) => savePushSubscription(deps.db, userId, input),
);

export const unsubscribePushAction = authedAction(
  unsubscribeInput,
  (deps, input, userId) =>
    removePushSubscription(deps.db, userId, input.endpoint),
);

export const sendTestPushAction = authedAction(
  noInput,
  async (deps, _input, userId) => {
    const t = await getTranslations("Push.test");
    return notifyUser(deps, userId, {
      title: t("title"),
      body: t("body"),
      url: "/account",
    });
  },
);
