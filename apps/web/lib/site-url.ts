/**
 * Public base URL for metadata, robots.txt and the sitemap. Same order as appUrl() in
 * packages/api: APP_URL, then Vercel's production domain, then AUTH_URL.
 */
export function siteUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.AUTH_URL) return process.env.AUTH_URL.replace(/\/$/, "");
  return "http://localhost:3000";
}
