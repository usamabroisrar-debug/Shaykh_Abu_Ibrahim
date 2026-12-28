import { cookies } from "next/headers";
import { LiquidGlassVault } from "@/components/auth/vault/LiquidGlassVault";
import { getLocaleFromCookies } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata({
  title: "Liquid Glass Vault — Demo Mode",
  description:
    "Isolated visual demonstration of the Liquid Glass Vault 2FA verification UI.",
  path: "/admin-verify/demo",
  noIndex: true,
});

export default async function AdminVerifyDemoPage() {
  const locale = getLocaleFromCookies(await cookies());

  return (
    <LiquidGlassVault
      mode="demo"
      locale={locale}
      initialMaskedEmail="ad***@shaykhabuibrahim.com"
      initialExpiresAt="2099-01-01T00:05:00.000Z"
      initialResendAvailableAt="2099-01-01T00:01:00.000Z"
    />
  );
}
