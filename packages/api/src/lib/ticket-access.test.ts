import { describe, expect, it } from 'vitest';
import {
  TICKETS_TOKEN_PREFIX,
  VERIFY_EMAIL_TOKEN_PREFIX,
  parseVerifyEmailIdentifier,
  resolveTicketAccess,
  verifyEmailIdentifier,
} from './ticket-access';

const verified = new Date('2026-11-30T12:00:00Z');

describe('resolveTicketAccess', () => {
  it('gives nobody access without an account or a magic link', () => {
    expect(resolveTicketAccess(null, null)).toEqual({ viewer: null, unverifiedEmail: null });
  });

  it('does not match orders by email for an account that has not confirmed it', () => {
    // The hole: signing up with a buyer's address must not reveal their tickets.
    expect(resolveTicketAccess({ email: 'Buyer@Example.com', emailVerified: null }, null)).toEqual({
      viewer: null,
      unverifiedEmail: 'buyer@example.com',
    });
  });

  it('lets a verified account see orders bought with its email', () => {
    expect(resolveTicketAccess({ email: 'Buyer@Example.com', emailVerified: verified }, null)).toEqual({
      viewer: { email: 'buyer@example.com', source: 'account' },
      unverifiedEmail: null,
    });
  });

  it('keeps magic-link guest access working without an account', () => {
    expect(resolveTicketAccess(null, 'guest@example.com')).toEqual({
      viewer: { email: 'guest@example.com', source: 'guest' },
      unverifiedEmail: null,
    });
  });

  it('falls back to the magic-link email while the account is unverified', () => {
    expect(resolveTicketAccess({ email: 'me@example.com', emailVerified: null }, 'guest@example.com')).toEqual({
      viewer: { email: 'guest@example.com', source: 'guest' },
      unverifiedEmail: 'me@example.com',
    });
  });

  it('prefers a verified account over a magic-link session', () => {
    expect(resolveTicketAccess({ email: 'me@example.com', emailVerified: verified }, 'guest@example.com').viewer).toEqual({
      email: 'me@example.com',
      source: 'account',
    });
  });
});

describe('email verification token identifiers', () => {
  it('round-trips the user id and email', () => {
    expect(parseVerifyEmailIdentifier(verifyEmailIdentifier(42, 'ana@example.com'))).toEqual({
      userId: 42,
      email: 'ana@example.com',
    });
  });

  it('keeps everything after the user id as the email', () => {
    expect(parseVerifyEmailIdentifier(`${VERIFY_EMAIL_TOKEN_PREFIX}7:odd:name@example.com`)).toEqual({
      userId: 7,
      email: 'odd:name@example.com',
    });
  });

  it.each([
    `${TICKETS_TOKEN_PREFIX}ana@example.com`,
    'ana@example.com',
    `${VERIFY_EMAIL_TOKEN_PREFIX}ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}:ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}0:ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}07:ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}-1:ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}1.5:ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}12345678901:ana@example.com`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}42:`,
    `${VERIFY_EMAIL_TOKEN_PREFIX}42:not-an-email`,
  ])('rejects %j', (identifier) => {
    expect(parseVerifyEmailIdentifier(identifier)).toBeNull();
  });

  it('uses prefixes that never match each other, so a token only works for its own purpose', () => {
    expect(TICKETS_TOKEN_PREFIX.startsWith(VERIFY_EMAIL_TOKEN_PREFIX)).toBe(false);
    expect(VERIFY_EMAIL_TOKEN_PREFIX.startsWith(TICKETS_TOKEN_PREFIX)).toBe(false);
    // They're used in SQL LIKE '<prefix>%', so they must not contain wildcards.
    expect(`${TICKETS_TOKEN_PREFIX}${VERIFY_EMAIL_TOKEN_PREFIX}`).not.toMatch(/[%_\\]/);
  });
});
