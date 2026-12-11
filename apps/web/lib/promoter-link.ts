/**
 * RRPP links (RRPP-001): a buyer who arrives with ?rp=CODE keeps the code on
 * every Boletify link until checkout, which credits the order to that promoter.
 */

/** The promoter code from a search param, or null if missing or malformed. */
export function promoterParam(value: string | string[] | undefined | null): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9-]{3,20}$/.test(code) ? code : null;
}

/** href with ?rp=CODE added (or nothing added when there's no code). */
export function withPromoter(href: string, code: string | null): string {
  if (!code) return href;
  return `${href}${href.includes("?") ? "&" : "?"}rp=${encodeURIComponent(code)}`;
}
