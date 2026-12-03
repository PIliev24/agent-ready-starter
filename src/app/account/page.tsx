import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { requireSession } from "@/features/auth/queries";
import { BillingPanel } from "@/features/billing/components/billing-panel";
import { billingForUser } from "@/features/billing/queries";
import { PushToggle } from "@/features/push/components/push-toggle";
import { publicEnv } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Account"))("title") };
}

export default async function AccountPage() {
  const session = await requireSession("/account");
  const billing = await billingForUser(session.userId);
  const t = await getTranslations();
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-display">{t("Account.title")}</h1>
        <SignOutButton />
      </div>
      <p className="text-body-s text-muted-foreground" data-testid="email">
        {session.email}
      </p>
      <section className="flex flex-col gap-3">
        <h2 className="text-title">{t("Billing.title")}</h2>
        <BillingPanel state={billing} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-title">{t("Push.title")}</h2>
        <PushToggle vapidPublicKey={publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY} />
      </section>
    </>
  );
}
