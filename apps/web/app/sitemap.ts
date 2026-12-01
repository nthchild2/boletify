import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site-url";

/** The public pages. Event pages are found from /events, which links to each one. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return ["/", "/events", "/precios", "/about", "/ayuda", "/terminos", "/privacidad"].map((path) => ({
    url: `${base}${path === "/" ? "" : path}`,
  }));
}
