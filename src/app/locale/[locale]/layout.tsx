import { notFound } from "next/navigation";
import { PublicShell } from "@/components/layout/PublicShell";
import type { SiteLocale } from "@/lib/locale";

export default async function LocalizedPublicLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (locale !== "ur" && locale !== "ar") {
    notFound();
  }

  return <PublicShell locale={locale as SiteLocale}>{children}</PublicShell>;
}
