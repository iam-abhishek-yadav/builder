import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in-only and admin pages: nothing useful for search results.
      // Rules are prefix matches, so "/launch$" (exact) keeps /launchpad crawlable.
      disallow: [
        "/api/",
        "/studio",
        "/settings",
        "/me",
        "/bookmarks",
        "/launch$",
        "/sign-in",
        "/sign-up",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
