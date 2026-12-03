import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/site-header";
import { currentSession } from "@/features/auth/queries";
import { brand } from "@/lib/brand";
import { publicEnv } from "@/lib/env";
import "./globals.css";
import { Providers } from "./providers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: { template: `%s · ${t("Brand.name")}`, default: t("Brand.name") },
    description: t("Brand.tagline"),
  };
}

export const viewport: Viewport = { themeColor: brand.themeColor };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const env = publicEnv();
  const session = await currentSession();
  return (
    <html lang={await getLocale()} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <Providers
            posthogKey={env.NEXT_PUBLIC_POSTHOG_KEY}
            posthogHost={env.NEXT_PUBLIC_POSTHOG_HOST}
          >
            <div className="mx-auto flex w-full max-w-app flex-1 flex-col px-4">
              <SiteHeader signedIn={session !== null} />
              <main className="flex flex-1 flex-col gap-6 py-8">
                {children}
              </main>
            </div>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
