/**
 * Box office (POS-001), pure parts: what a door sale may contain and the
 * end-of-night cash-up (corte de caja). No database access here.
 */

/** How the door took the money. Card terminals are the venue's own, not Stripe. */
export const DOOR_PAYMENT_METHODS = ['cash', 'terminal'] as const;
export type DoorPaymentMethod = (typeof DOOR_PAYMENT_METHODS)[number];

export const DOOR_METHOD_LABEL: Record<DoorPaymentMethod, string> = {
  cash: 'Efectivo',
  terminal: 'Terminal',
};

export const MAX_DOOR_TICKETS = 20;

export class BoxOfficeError extends Error {
  constructor(
    public code: 'BAD_REQUEST' | 'NOT_FOUND' | 'CONFLICT' | 'PRECONDITION_FAILED',
    message: string,
  ) {
    super(message);
    this.name = 'BoxOfficeError';
  }
}

export function isDoorPaymentMethod(value: unknown): value is DoorPaymentMethod {
  return typeof value === 'string' && (DOOR_PAYMENT_METHODS as readonly string[]).includes(value);
}

/** Merge repeated tiers, drop zero lines, enforce the per-sale limit. */
export function normalizeDoorItems(items: Array<{ tierId: number; quantity: number }>): Map<number, number> {
  const wanted = new Map<number, number>();
  for (const { tierId, quantity } of items) {
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new BoxOfficeError('BAD_REQUEST', 'Cantidad inválida.');
    }
    if (quantity > 0) wanted.set(tierId, (wanted.get(tierId) ?? 0) + quantity);
  }
  const total = Array.from(wanted.values()).reduce((a, b) => a + b, 0);
  if (total === 0) throw new BoxOfficeError('BAD_REQUEST', 'Elige al menos un boleto.');
  if (total > MAX_DOOR_TICKETS) {
    throw new BoxOfficeError('BAD_REQUEST', `Máximo ${MAX_DOOR_TICKETS} boletos por venta.`);
  }
  return wanted;
}

/** Door price is the tier price: no service fee, no Stripe fee. */
export function doorSaleTotal(lines: Array<{ price: number; quantity: number }>): number {
  return lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
}

// ---------------------------------------------------------------------------
// Cash-up
// ---------------------------------------------------------------------------

/** Paid door orders grouped by seller and payment method. */
export type CashUpOrderRow = {
  sellerId: number | null;
  seller: string;
  method: string;
  orders: number;
  amount: number;
};

/** Door tickets grouped by seller and tier. */
export type CashUpTicketRow = {
  sellerId: number | null;
  seller: string;
  tierName: string;
  tickets: number;
};

export type CashUpTotals = { sales: number; tickets: number; cash: number; terminal: number; total: number };

export type CashUpSeller = CashUpTotals & {
  sellerId: number | null;
  seller: string;
  tiers: Array<{ name: string; tickets: number }>;
};

export type CashUp = { sellers: CashUpSeller[]; totals: CashUpTotals };

function emptyTotals(): CashUpTotals {
  return { sales: 0, tickets: 0, cash: 0, terminal: 0, total: 0 };
}

/** One block per person who sold at the door, biggest total first, plus the grand total. */
export function summarizeCashUp(orderRows: CashUpOrderRow[], ticketRows: CashUpTicketRow[]): CashUp {
  const bySeller = new Map<string, CashUpSeller>();
  const keyOf = (r: { sellerId: number | null; seller: string }) => (r.sellerId === null ? `?${r.seller}` : String(r.sellerId));
  const sellerFor = (r: { sellerId: number | null; seller: string }) => {
    const key = keyOf(r);
    let s = bySeller.get(key);
    if (!s) {
      s = { sellerId: r.sellerId, seller: r.seller, tiers: [], ...emptyTotals() };
      bySeller.set(key, s);
    }
    return s;
  };

  for (const r of orderRows) {
    const s = sellerFor(r);
    s.sales += r.orders;
    s.total += r.amount;
    if (r.method === 'cash') s.cash += r.amount;
    else s.terminal += r.amount;
  }
  for (const r of ticketRows) {
    const s = sellerFor(r);
    s.tickets += r.tickets;
    const tier = s.tiers.find((t) => t.name === r.tierName);
    if (tier) tier.tickets += r.tickets;
    else s.tiers.push({ name: r.tierName, tickets: r.tickets });
  }

  const sellers = Array.from(bySeller.values()).sort((a, b) => b.total - a.total || a.seller.localeCompare(b.seller));
  for (const s of sellers) s.tiers.sort((a, b) => b.tickets - a.tickets || a.name.localeCompare(b.name));

  const totals = sellers.reduce<CashUpTotals>((t, s) => {
    t.sales += s.sales;
    t.tickets += s.tickets;
    t.cash += s.cash;
    t.terminal += s.terminal;
    t.total += s.total;
    return t;
  }, emptyTotals());

  return { sellers, totals };
}
