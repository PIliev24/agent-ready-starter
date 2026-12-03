import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <>
      <h1 className="text-display">{t("title")}</h1>
      <p className="text-body text-muted-foreground">{t("body")}</p>
      <Link href="/" className={buttonVariants({ className: "self-start" })}>
        {t("home")}
      </Link>
    </>
  );
}
