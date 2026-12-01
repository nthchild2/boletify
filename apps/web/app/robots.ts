import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site-url";

/** Public pages are crawlable; accounts, orders, tickets, checkout and the organiser area are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/checkout/", "/debug", "/order/", "/org/", "/profile", "/tickets"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
