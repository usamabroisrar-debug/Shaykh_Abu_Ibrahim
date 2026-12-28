import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/admin/",
        "/admin-verify",
        "/admin-verify/",
        "/student",
        "/student/",
        "/teacher",
        "/teacher/",
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
        "/live-class/",
        "/certificates/",
        "/api/",
      ],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
