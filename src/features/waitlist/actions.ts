"use server";

import { getTranslations } from "next-intl/server";
import { action } from "@/deps";
import { joinWaitlistInput } from "./schema";
import { joinWaitlist } from "./service";

export const joinWaitlistAction = action(
  joinWaitlistInput,
  async (deps, input) => {
    const t = await getTranslations("Email.waitlist");
    return joinWaitlist(deps, input, {
      subject: t("subject"),
      heading: t("heading"),
      paragraphs: [t("body")],
    });
  },
);
