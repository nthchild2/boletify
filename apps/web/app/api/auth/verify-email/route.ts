/**
 * POST /api/auth/verify-email  (form field: token)
 * Redeems an email verification link and marks the account's email as verified.
 *
 * It's a POST from a button on /auth/verificar rather than the emailed GET
 * link itself, so mail scanners that pre-open links can't confirm an email
 * on the owner's behalf.
 */

import { NextResponse } from 'next/server';
import { Routes } from '@boletify/routes';
import { consumeEmailVerificationToken } from '@boletify/api/tickets';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  // A plain HTML form posts application/x-www-form-urlencoded.
  const form = new URLSearchParams(await request.text().catch(() => ''));
  const token = form.get('token');
  const verified = token ? await consumeEmailVerificationToken(token) : false;

  const result = verified ? 'listo=1' : 'error=1';
  return NextResponse.redirect(new URL(`${Routes.AUTH_VERIFY_EMAIL}?${result}`, request.url), 303);
}
