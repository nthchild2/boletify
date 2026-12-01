/**
 * Who may see orders matched by buyer email (AUTH-002). Pure rules, shared by
 * "Mis boletos" on the web and GET /api/tickets for the native app.
 *
 * Orders aren't linked to accounts: they're found by the email typed at
 * checkout. Anyone can sign up with any address, so an account only counts
 * once it has confirmed its email with a one-time link. A guest proves the
 * same thing by opening a magic link.
 */

/** verification_tokens.identifier prefixes. A token only works for its own purpose. */
export const TICKETS_TOKEN_PREFIX = 'tickets:';
export const VERIFY_EMAIL_TOKEN_PREFIX = 'verify-email:';

/** A signed-in account, as far as ticket access cares. */
export type AccountEmail = { email: string; emailVerified: Date | null };

/** Someone who has proven they own `email`; only they may see orders bought with it. */
export type TicketViewer = { email: string; source: 'account' | 'guest' };

export type TicketAccess = {
  viewer: TicketViewer | null;
  /** Set when a signed-in account hasn't confirmed its email yet, so the UI can offer to. */
  unverifiedEmail: string | null;
};

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * A verified account sees orders bought with its email. Otherwise fall back
 * to the guest magic-link session, if any; an unverified account never does.
 */
export function resolveTicketAccess(account: AccountEmail | null, guestEmail: string | null): TicketAccess {
  if (account?.emailVerified) {
    return { viewer: { email: normalizeEmail(account.email), source: 'account' }, unverifiedEmail: null };
  }
  return {
    viewer: guestEmail ? { email: normalizeEmail(guestEmail), source: 'guest' } : null,
    unverifiedEmail: account ? normalizeEmail(account.email) : null,
  };
}

/** Token identifier for "user <id> owns <email>". Binding both means a link can't verify another account or address. */
export function verifyEmailIdentifier(userId: number, email: string): string {
  return `${VERIFY_EMAIL_TOKEN_PREFIX}${userId}:${email}`;
}

export function parseVerifyEmailIdentifier(identifier: string): { userId: number; email: string } | null {
  if (!identifier.startsWith(VERIFY_EMAIL_TOKEN_PREFIX)) return null;
  const rest = identifier.slice(VERIFY_EMAIL_TOKEN_PREFIX.length);
  const match = /^([1-9]\d{0,9}):(.+@.+)$/.exec(rest);
  if (!match) return null;
  const userId = Number(match[1]);
  if (!Number.isSafeInteger(userId)) return null;
  return { userId, email: match[2] };
}
