/**
 * Promoters / RRPP (RRPP-001), pure parts: link codes, commission and the
 * report. No database access here.
 */

export const MAX_COMMISSION_PERCENT = 50;

/** Codes are what goes after ?rp= : 3 to 20 letters, digits or dashes, uppercase. */
export function normalizePromoterCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9-]{3,20}$/.test(code) ? code : null;
}

/** Commission on ticket revenue (after promo discounts), rounded to the cent. */
export function commissionFor(revenue: number, percent: number): number {
  if (revenue <= 0 || percent <= 0) return 0;
  return Math.round((revenue * Math.min(percent, MAX_COMMISSION_PERCENT)) / 100);
}

export type PromoterRow = {
  id: number;
  name: string;
  code: string;
  commissionPercent: number;
  active: boolean;
};

export type PromoterSalesRow = { promoterId: number; orders: number; tickets: number; revenue: number };

export type PromoterReportLine = PromoterRow & {
  orders: number;
  tickets: number;
  revenue: number;
  commission: number;
};

export type PromoterReport = {
  promoters: PromoterReportLine[];
  totals: { orders: number; tickets: number; revenue: number; commission: number };
};

/** One line per promoter (active first, then by revenue), with what they sold and earned. */
export function buildPromoterReport(promoters: PromoterRow[], sales: PromoterSalesRow[]): PromoterReport {
  const lines = promoters.map((p) => {
    const s = sales.find((r) => r.promoterId === p.id);
    const revenue = s?.revenue ?? 0;
    return {
      ...p,
      orders: s?.orders ?? 0,
      tickets: s?.tickets ?? 0,
      revenue,
      commission: commissionFor(revenue, p.commissionPercent),
    };
  });
  lines.sort(
    (a, b) => Number(b.active) - Number(a.active) || b.revenue - a.revenue || a.name.localeCompare(b.name),
  );
  const totals = lines.reduce(
    (t, l) => ({
      orders: t.orders + l.orders,
      tickets: t.tickets + l.tickets,
      revenue: t.revenue + l.revenue,
      commission: t.commission + l.commission,
    }),
    { orders: 0, tickets: 0, revenue: 0, commission: 0 },
  );
  return { promoters: lines, totals };
}
