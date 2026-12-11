/**
 * GET  /api/org/events/:id/box-office → { event, tiers, cashUp }
 * POST /api/org/events/:id/box-office { items, method, buyerName?, buyerEmail?, admit? }
 *      → { sale, tiers, cashUp }
 *
 * Door staff and up (web session or Bearer token), same check as check-in.
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  BoxOfficeError,
  DOOR_PAYMENT_METHODS,
  MAX_DOOR_TICKETS,
  getCashUp,
  getDoorTiers,
  sellAtDoor,
} from '@boletify/api/box-office';
import { requireEventCheckIn } from '../check-in/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATUS: Record<BoxOfficeError['code'], number> = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PRECONDITION_FAILED: 412,
};

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireEventCheckIn(request, (await params).id);
  if (ctx instanceof NextResponse) return ctx;
  const [tiers, cashUp] = await Promise.all([getDoorTiers(ctx.event.id), getCashUp(ctx.event.id)]);
  return NextResponse.json({ event: ctx.event, tiers, cashUp });
}

const bodySchema = z.object({
  items: z
    .array(z.object({ tierId: z.number().int().positive(), quantity: z.number().int().min(0).max(MAX_DOOR_TICKETS) }))
    .min(1)
    .max(20),
  method: z.enum(DOOR_PAYMENT_METHODS),
  buyerName: z.string().max(120).optional(),
  buyerEmail: z.union([z.literal(''), z.string().email().max(200)]).optional(),
  admit: z.boolean().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireEventCheckIn(request, (await params).id);
  if (ctx instanceof NextResponse) return ctx;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Revisa la venta: boletos, forma de pago o correo.' }, { status: 400 });
  }

  try {
    const sale = await sellAtDoor({ ...parsed.data, eventId: ctx.event.id, userId: ctx.userId, staff: ctx.staff });
    const [tiers, cashUp] = await Promise.all([getDoorTiers(ctx.event.id), getCashUp(ctx.event.id)]);
    return NextResponse.json({ sale, tiers, cashUp });
  } catch (err) {
    if (err instanceof BoxOfficeError) {
      return NextResponse.json({ error: err.message }, { status: STATUS[err.code] });
    }
    throw err;
  }
}
