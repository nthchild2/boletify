/**
 * Cleans a page URL before Vercel Web Analytics sends it:
 * - no query string or hash: ticket links carry an access key (/tickets/<order>?k=…) and
 *   magic links a token (/tickets/acceso?token=…);
 * - order numbers in the path become a placeholder (/order/[orderNumber], /tickets/[orderNumber]).
 */
export function cleanAnalyticsUrl(url: string): string {
  const u = new URL(url);
  const path = u.pathname
    .replace(/^\/order\/[^/]+/, "/order/[orderNumber]")
    .replace(/^\/tickets\/(?!acceso(?:\/|$))[^/]+/, "/tickets/[orderNumber]");
  return u.origin + path;
}
