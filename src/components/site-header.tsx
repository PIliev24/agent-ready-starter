import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

/** The session decides the links. Sign-out lives on /account. */
export async function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations();
  return (
    <header className="flex min-h-header items-center justify-between gap-4">
      <Link href="/" className="text-title">
        {t("Brand.name")}
      </Link>
      <nav className="flex items-center gap-1">
        {signedIn ? (
          <>
            <Link
              href="/notes"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t("Nav.notes")}
            </Link>
            <Link
              href="/account"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t("Nav.account")}
            </Link>
          </>
        ) : (
          <Link
            href="/sign-in"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("Nav.signIn")}
          </Link>
        )}
      </nav>
    </header>
  );
}
