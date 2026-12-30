function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

export function getSiteUrl() {
  if (process.env.VERCEL_ENV === "preview") {
    const previewUrl = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
    if (previewUrl) {
      const normalized = previewUrl.startsWith("http")
        ? previewUrl
        : `https://${previewUrl}`;
      return trimTrailingSlash(normalized);
    }
  }

  const explicitUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL;

  if (explicitUrl) {
    const normalized = explicitUrl.startsWith("http")
      ? explicitUrl
      : `https://${explicitUrl}`;

    return trimTrailingSlash(normalized);
  }

  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000";
  }

  return "https://shaykhabuibrahim.com";
}

export function getSiteOriginForMetadata() {
  const siteUrl = getSiteUrl();

  if (siteUrl.startsWith("http://localhost")) {
    return "https://shaykhabuibrahim.com";
  }

  return siteUrl;
}
