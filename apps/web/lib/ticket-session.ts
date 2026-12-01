/**
 * Who is looking at "Mis boletos"?
 *
 * - A signed-in user (Auth.js session) sees orders bought with their email,
 *   once they've confirmed that email (see resolveTicketAccess).
 * - A guest who opened a magic link gets a signed cookie holding the email
 *   they proved they own, valid for 30 days.
 */

import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import {
  getAccountEmail,
  resolveTicketAccess,
  type AccountEmail,
  type TicketAccess,
  type TicketViewer,
} from '@boletify/api/tickets';
import { auth } from './auth';

export const TICKET_COOKIE = 'boletify_tickets';
export const TICKET_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // seconds

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error('AUTH_SECRET is not set');
  return value;
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(`ticket-session:${payload}`).digest('base64url');
}

export function createGuestCookieValue(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + TICKET_COOKIE_MAX_AGE }),
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readGuestCookieValue(value: string | undefined): string | null {
  if (!value) return null;
  const [payload, signature] = value.split('.');
  if (!payload || !signature) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const { e, x } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof e !== 'string' || typeof x !== 'number' || x < Date.now() / 1000) return null;
    return e;
  } catch {
    return null;
  }
}

export type { TicketViewer };

/** Who may see which orders, plus whether the signed-in account still has to confirm its email. */
export async function getTicketAccess(): Promise<TicketAccess> {
  let userId = 0;
  try {
    userId = Number((await auth())?.user?.id) || 0;
  } catch {
    // no usable session: fall through to the guest cookie
  }
  const account: AccountEmail | null = userId ? await getAccountEmail(userId) : null;
  const store = await cookies();
  const guestEmail = readGuestCookieValue(store.get(TICKET_COOKIE)?.value);
  return resolveTicketAccess(account, guestEmail);
}

/** Someone who has proven they own an email, or null. Only they may see orders bought with it. */
export async function getTicketViewer(): Promise<TicketViewer | null> {
  return (await getTicketAccess()).viewer;
}
