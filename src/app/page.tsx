import { getTranslations } from "next-intl/server";
import { WaitlistForm } from "@/features/waitlist/components/waitlist-form";

export default async function HomePage() {
  const t = await getTranslations("Home");
  return (
    <>
      <section className="flex flex-col gap-3">
        <h1 className="text-display">{t("headline")}</h1>
        <p className="text-body text-muted-foreground">{t("subhead")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-title">{t("waitlistTitle")}</h2>
        <WaitlistForm source="home" />
      </section>
    </>
  );
}
