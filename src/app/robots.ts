import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/place/", "/guide/", "/course/", "/map", "/community"],
        disallow: [
          "/admin",
          "/mypage",
          "/api/",
          "/auth/",
          "/login",
          "/signup",
          "/forgot-password",
          "/onboarding"
        ]
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl
  };
}
