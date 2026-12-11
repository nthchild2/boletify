/**
 * Promoters / RRPP (RRPP-001). The organiser (admin or owner) gives each
 * promoter a code; buyers who arrive with ?rp=CODE on an event, the venue
 * page or the widget have their order credited to that promoter. The report
 * shows what each one sold and the commission the organiser owes them
 * (settled outside Boletify).
 */

import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { db, events, orders, promoters, tickets } from '@boletify/db';
import { getOrganiserId } from './organiser';
import {
  MAX_COMMISSION_PERCENT,
  buildPromoterReport,
  normalizePromoterCode,
  type PromoterReport,
} from './rrpp';

export class PromoterError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'CONFLICT' | 'BAD_REQUEST',
    message: string,
  ) {
    super(message);
    this.name = 'PromoterError';
  }
}

async function requireManager(userId: number): Promise<number> {
  const organiserId = await getOrganiserId(userId, 'manage');
  if (organiserId === null) throw new PromoterError('NOT_FOUND', 'No tienes permiso para ver los RRPP.');
  return organiserId;
}

function checkPercent(percent: number): void {
  if (!Number.isInteger(percent) || percent < 0 || percent > MAX_COMMISSION_PERCENT) {
    throw new PromoterError('BAD_REQUEST', `La comisión va de 0 a ${MAX_COMMISSION_PERCENT}%.`);
  }
}

/** Every promoter of the organiser with paid sales and commission so far. */
export async function getPromoterReport(userId: number): Promise<PromoterReport> {
  const organiserId = await requireManager(userId);
  const rows = await db
    .select({
      id: promoters.id,
      name: promoters.name,
      code: promoters.code,
      commissionPercent: promoters.commissionPercent,
      active: promoters.active,
    })
    .from(promoters)
    .where(eq(promoters.organiserId, organiserId))
    .orderBy(asc(promoters.createdAt));
  if (rows.length === 0) return buildPromoterReport([], []);

  const ids = rows.map((r) => r.id);
  const orderSales = await db
    .select({
      promoterId: sql<number>`${orders.promoterId}`.mapWith(Number),
      orders: count(),
      revenue: sql<number>`coalesce(sum(${orders.subtotal} - coalesce(${orders.discountAmount}, 0)), 0)`.mapWith(Number),
    })
    .from(orders)
    .where(and(inArray(orders.promoterId, ids), eq(orders.status, 'paid')))
    .groupBy(orders.promoterId);
  const ticketSales = await db
    .select({ promoterId: sql<number>`${orders.promoterId}`.mapWith(Number), tickets: count() })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .where(and(inArray(orders.promoterId, ids), eq(orders.status, 'paid'), inArray(tickets.status, ['valid', 'used'])))
    .groupBy(orders.promoterId);

  return buildPromoterReport(
    rows,
    orderSales.map((o) => ({
      ...o,
      tickets: ticketSales.find((t) => t.promoterId === o.promoterId)?.tickets ?? 0,
    })),
  );
}

export async function addPromoter(
  userId: number,
  input: { name: string; code: string; commissionPercent: number },
): Promise<{ id: number; code: string }> {
  const organiserId = await requireManager(userId);
  const name = input.name.trim();
  if (name.length < 2) throw new PromoterError('BAD_REQUEST', 'Escribe el nombre del RRPP.');
  const code = normalizePromoterCode(input.code);
  if (!code) throw new PromoterError('BAD_REQUEST', 'El código lleva de 3 a 20 letras, números o guiones.');
  checkPercent(input.commissionPercent);

  const [taken] = await db
    .select({ id: promoters.id })
    .from(promoters)
    .where(and(eq(promoters.organiserId, organiserId), eq(promoters.code, code)))
    .limit(1);
  if (taken) throw new PromoterError('CONFLICT', `Ya tienes un RRPP con el código ${code}.`);

  const [row] = await db
    .insert(promoters)
    .values({ organiserId, name, code, commissionPercent: input.commissionPercent })
    .returning({ id: promoters.id, code: promoters.code });
  return row;
}

/** Change the commission or switch a promoter's link on or off (codes don't change). */
export async function updatePromoter(
  userId: number,
  input: { id: number; commissionPercent?: number; active?: boolean },
): Promise<void> {
  const organiserId = await requireManager(userId);
  if (input.commissionPercent !== undefined) checkPercent(input.commissionPercent);
  const updated = await db
    .update(promoters)
    .set({
      ...(input.commissionPercent !== undefined ? { commissionPercent: input.commissionPercent } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    })
    .where(and(eq(promoters.id, input.id), eq(promoters.organiserId, organiserId)))
    .returning({ id: promoters.id });
  if (updated.length === 0) throw new PromoterError('NOT_FOUND', 'Ese RRPP no existe.');
}

/**
 * The active promoter behind ?rp=CODE for this event's organiser, or null.
 * An unknown code never blocks a sale; the order just isn't credited.
 */
export async function findPromoterForEvent(eventId: number, rawCode: string | null | undefined): Promise<number | null> {
  const code = rawCode ? normalizePromoterCode(rawCode) : null;
  if (!code) return null;
  const [row] = await db
    .select({ id: promoters.id })
    .from(promoters)
    .innerJoin(events, eq(events.organiserId, promoters.organiserId))
    .where(and(eq(events.id, eventId), eq(promoters.code, code), eq(promoters.active, true)))
    .limit(1);
  return row?.id ?? null;
}
