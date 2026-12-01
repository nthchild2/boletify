/**
 * POST /api/auth/verify-email/request
 * Emails the signed-in account a one-time link to confirm its email. Until it
 * does, "Mis boletos" won't show orders bought with that address.
 * Web: Auth.js session cookie. Native: Authorization: Bearer <token>.
 */

import { NextResponse } from 'next/server';
import { requestEmailVerification } from '@boletify/api/tickets';
import { auth } from '../../../../../lib/auth';
import { verifyToken } from '../../token';

export const runtime = 'nodejs';

async function signedInUserId(request: Request): Promise<number | null> {
  const header = request.headers.get('authorization');
  if (header?.startsWith('Bearer ')) return verifyToken(header.slice(7))?.sub ?? null;
  try {
    const id = Number((await auth())?.user?.id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const userId = await signedInUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  try {
    const result = await requestEmailVerification(userId);
    if (!result) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('[auth/verify-email/request] failed', err);
    return NextResponse.json({ error: 'No pudimos enviar el enlace. Intenta de nuevo.' }, { status: 500 });
  }
}
