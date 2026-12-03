import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { currentSession, enabledProviders } from "@/features/auth/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("SignIn"))("title") };
}

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;
  if (await currentSession()) redirect(nextPath ?? "/notes");
  const t = await getTranslations("SignIn");
  return (
    <>
      <h1 className="text-display">{t("title")}</h1>
      <SignInForm next={nextPath} providers={enabledProviders()} />
    </>
  );
}
