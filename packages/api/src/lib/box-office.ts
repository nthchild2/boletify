/**
 * Box office (POS-001): door staff sell tickets at the venue.
 *
 * The money is taken at the door (cash or the venue's own card terminal),
 * so a door order is created already paid, carries no Boletify service fee
 * and is never paid out through Stripe Connect (payoutStatus 'none').
 * Inventory comes from the same tiers as online sales, reserved with the
 * same conditional UPDATE, so the door can't oversell what's left online.
 *
 * Callers must first check that the user works the door for the event
 * (getOwnedEvent in ./checkin); every function here is scoped to that event.
 */

import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { db, events, orders, ticketTiers, tickets, users } from '@boletify/db';
import {
  BoxOfficeError,
  doorSaleTotal,
  normalizeDoorItems,
  summarizeCashUp,
  type CashUp,
  type DoorPaymentMethod,
} from './cash-up';
import { releaseStaleHoldsSafely, releaseTier, reserveTier } from './checkout';
import { generateOrderNumber, generateTicketNumber, signTicketQr } from './codes';

export {
  BoxOfficeError,
  DOOR_METHOD_LABEL,
  DOOR_PAYMENT_METHODS,
  MAX_DOOR_TICKETS,
  isDoorPaymentMethod,
  type CashUp,
  type DoorPaymentMethod,
} from './cash-up';

export type DoorTier = { id: number; name: string; price: number; available: number };

/** Tiers the door can sell, with what's left (abandoned online holds returned first). */
export async function getDoorTiers(eventId: number): Promise<DoorTier[]> {
  await releaseStaleHoldsSafely(eventId);
  const rows = await db
    .select({ id: ticketTiers.id, name: ticketTiers.name, price: ticketTiers.price, quantity: ticketTiers.quantity, sold: ticketTiers.sold })
    .from(ticketTiers)
    .where(eq(ticketTiers.eventId, eventId))
    .orderBy(asc(ticketTiers.price), asc(ticketTiers.id));
  return rows.map((t) => ({ id: t.id, name: t.name, price: t.price, available: Math.max(t.quantity - t.sold, 0) }));
}

export type DoorSaleInput = {
  eventId: number;
  userId: number;
  /** Name recorded as checked_in_by on admitted tickets. */
  staff: string;
  items: Array<{ tierId: number; quantity: number }>;
  method: DoorPaymentMethod;
  buyerName?: string;
  buyerEmail?: string;
  /** Let them in now (default). Otherwise the tickets stay valid for a later scan. */
  admit?: boolean;
};

export type DoorSale = { orderNumber: string; total: number; tickets: string[]; admitted: boolean };

export async function sellAtDoor(input: DoorSaleInput): Promise<DoorSale> {
  const wanted = normalizeDoorItems(input.items);

  const [event] = await db
    .select({ id: events.id, status: events.status })
    .from(events)
    .where(eq(events.id, input.eventId))
    .limit(1);
  if (!event) throw new BoxOfficeError('NOT_FOUND', 'Evento no encontrado.');
  if (event.status !== 'published') {
    throw new BoxOfficeError('PRECONDITION_FAILED', 'Solo se vende en taquilla en eventos publicados.');
  }

  const tiers = await getDoorTiers(event.id);
  const lines: Array<{ tier: DoorTier; quantity: number }> = [];
  for (const [tierId, quantity] of Array.from(wanted.entries())) {
    const tier = tiers.find((t) => t.id === tierId);
    if (!tier) throw new BoxOfficeError('NOT_FOUND', 'Ese tipo de boleto no existe.');
    if (quantity > tier.available) {
      throw new BoxOfficeError('CONFLICT', `Solo quedan ${tier.available} boletos de ${tier.name}.`);
    }
    lines.push({ tier, quantity });
  }

  const ticketDrafts = lines.flatMap(({ tier, quantity }) =>
    Array.from({ length: quantity }, () => {
      const ticketNumber = generateTicketNumber();
      return { ticketTierId: tier.id, ticketNumber, qrCode: signTicketQr(ticketNumber) };
    }),
  );

  const reserved: Array<{ tierId: number; quantity: number }> = [];
  for (const { tier, quantity } of lines) {
    if (!(await reserveTier(tier.id, quantity))) {
      for (const r of reserved) await releaseTier(r.tierId, r.quantity);
      throw new BoxOfficeError('CONFLICT', `Se acaban de agotar los boletos de ${tier.name}.`);
    }
    reserved.push({ tierId: tier.id, quantity });
  }

  const total = doorSaleTotal(lines.map((l) => ({ price: l.tier.price, quantity: l.quantity })));
  const admit = input.admit !== false;
  const buyerName = input.buyerName?.trim() || 'Taquilla';
  const buyerEmail = input.buyerEmail?.trim().toLowerCase() ?? '';
  const now = new Date();
  let orderId: number | undefined;

  try {
    const orderNumber = generateOrderNumber();
    const [order] = await db
      .insert(orders)
      .values({
        orderNumber,
        eventId: event.id,
        buyerEmail,
        buyerName,
        status: 'paid',
        subtotal: total,
        serviceFee: 0,
        paymentProcessingFee: 0,
        oxxoFee: 0,
        total,
        discountAmount: 0,
        paymentMethod: input.method,
        channel: 'box_office',
        soldByUserId: input.userId,
        payoutStatus: 'none',
      })
      .returning({ id: orders.id });
    orderId = order.id;

    await db.insert(tickets).values(
      ticketDrafts.map((t) => ({
        ...t,
        orderId: order.id,
        status: admit ? 'used' : 'valid',
        checkedInAt: admit ? now : null,
        checkedInBy: admit ? input.staff : null,
        attendeeName: buyerName,
        attendeeEmail: buyerEmail || null,
      })),
    );

    return { orderNumber, total, tickets: ticketDrafts.map((t) => t.ticketNumber), admitted: admit };
  } catch (err) {
    // Give the tickets back; a half-written door order is cancelled, not left paid.
    if (orderId !== undefined) {
      await db
        .update(orders)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(orders.id, orderId))
        .catch(() => undefined);
    }
    for (const r of reserved) await releaseTier(r.tierId, r.quantity).catch(() => undefined);
    throw err;
  }
}

/** End-of-night cash-up for the event: what each person sold at the door. */
export async function getCashUp(eventId: number): Promise<CashUp> {
  const doorPaid = and(eq(orders.eventId, eventId), eq(orders.channel, 'box_office'), eq(orders.status, 'paid'));
  const seller = sql<string>`coalesce(${users.name}, ${users.email}, 'Sin nombre')`;

  const orderRows = await db
    .select({
      sellerId: orders.soldByUserId,
      seller,
      method: sql<string>`coalesce(${orders.paymentMethod}, 'cash')`,
      orders: count(),
      amount: sql<number>`coalesce(sum(${orders.total}), 0)`.mapWith(Number),
    })
    .from(orders)
    .leftJoin(users, eq(users.id, orders.soldByUserId))
    .where(doorPaid)
    .groupBy(orders.soldByUserId, users.name, users.email, orders.paymentMethod);

  const ticketRows = await db
    .select({ sellerId: orders.soldByUserId, seller, tierName: ticketTiers.name, tickets: count() })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .innerJoin(ticketTiers, eq(ticketTiers.id, tickets.ticketTierId))
    .leftJoin(users, eq(users.id, orders.soldByUserId))
    .where(and(doorPaid, inArray(tickets.status, ['valid', 'used'])))
    .groupBy(orders.soldByUserId, users.name, users.email, ticketTiers.name);

  return summarizeCashUp(orderRows, ticketRows);
}
