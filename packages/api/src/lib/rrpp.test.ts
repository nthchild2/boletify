import { describe, expect, it } from 'vitest';
import { buildPromoterReport, commissionFor, normalizePromoterCode } from './rrpp';

describe('normalizePromoterCode', () => {
  it('uppercases and trims a valid code', () => {
    expect(normalizePromoterCode('  ana-23 ')).toBe('ANA-23');
  });

  it('rejects short, long or odd codes', () => {
    expect(normalizePromoterCode('ab')).toBeNull();
    expect(normalizePromoterCode('a'.repeat(21))).toBeNull();
    expect(normalizePromoterCode('ana 23')).toBeNull();
    expect(normalizePromoterCode('añá')).toBeNull();
  });
});

describe('commissionFor', () => {
  it('is a percent of revenue, rounded to the cent', () => {
    expect(commissionFor(100000, 10)).toBe(10000);
    expect(commissionFor(33333, 15)).toBe(5000);
  });

  it('is zero with no revenue or no percent, and caps the percent', () => {
    expect(commissionFor(0, 10)).toBe(0);
    expect(commissionFor(100000, 0)).toBe(0);
    expect(commissionFor(100000, 90)).toBe(50000);
  });
});

describe('buildPromoterReport', () => {
  const promoters = [
    { id: 1, name: 'Ana', code: 'ANA', commissionPercent: 10, active: true },
    { id: 2, name: 'Beto', code: 'BETO', commissionPercent: 15, active: true },
    { id: 3, name: 'Caro', code: 'CARO', commissionPercent: 10, active: false },
  ];

  it('adds sales and commission per promoter, active and best first', () => {
    const report = buildPromoterReport(promoters, [
      { promoterId: 1, orders: 2, tickets: 3, revenue: 105000 },
      { promoterId: 2, orders: 4, tickets: 6, revenue: 210000 },
      { promoterId: 3, orders: 1, tickets: 1, revenue: 500000 },
    ]);
    expect(report.promoters.map((p) => p.code)).toEqual(['BETO', 'ANA', 'CARO']);
    expect(report.promoters[0]).toMatchObject({ orders: 4, tickets: 6, revenue: 210000, commission: 31500 });
    expect(report.totals).toEqual({ orders: 7, tickets: 10, revenue: 815000, commission: 92000 });
  });

  it('lists promoters with no sales yet at zero', () => {
    const report = buildPromoterReport(promoters.slice(0, 1), []);
    expect(report.promoters[0]).toMatchObject({ orders: 0, tickets: 0, revenue: 0, commission: 0 });
  });
});
