import { describe, expect, it } from 'vitest';
import {
  BoxOfficeError,
  MAX_DOOR_TICKETS,
  doorSaleTotal,
  isDoorPaymentMethod,
  normalizeDoorItems,
  summarizeCashUp,
} from './cash-up';

describe('normalizeDoorItems', () => {
  it('merges repeated tiers and drops zero lines', () => {
    const items = normalizeDoorItems([
      { tierId: 1, quantity: 2 },
      { tierId: 2, quantity: 0 },
      { tierId: 1, quantity: 1 },
    ]);
    expect(Array.from(items.entries())).toEqual([[1, 3]]);
  });

  it('rejects an empty sale', () => {
    expect(() => normalizeDoorItems([{ tierId: 1, quantity: 0 }])).toThrow(BoxOfficeError);
  });

  it('rejects negative or fractional quantities', () => {
    expect(() => normalizeDoorItems([{ tierId: 1, quantity: -1 }])).toThrow('Cantidad inválida.');
    expect(() => normalizeDoorItems([{ tierId: 1, quantity: 1.5 }])).toThrow('Cantidad inválida.');
  });

  it('caps a sale at the door limit', () => {
    expect(() => normalizeDoorItems([{ tierId: 1, quantity: MAX_DOOR_TICKETS + 1 }])).toThrow(/Máximo/);
    expect(normalizeDoorItems([{ tierId: 1, quantity: MAX_DOOR_TICKETS }]).get(1)).toBe(MAX_DOOR_TICKETS);
  });
});

describe('doorSaleTotal', () => {
  it('is the plain tier price, no fees', () => {
    expect(doorSaleTotal([{ price: 35000, quantity: 2 }, { price: 0, quantity: 1 }])).toBe(70000);
  });
});

describe('isDoorPaymentMethod', () => {
  it('only accepts cash and terminal', () => {
    expect(isDoorPaymentMethod('cash')).toBe(true);
    expect(isDoorPaymentMethod('terminal')).toBe(true);
    expect(isDoorPaymentMethod('card')).toBe(false);
    expect(isDoorPaymentMethod(undefined)).toBe(false);
  });
});

describe('summarizeCashUp', () => {
  it('splits cash and terminal per seller and totals the night', () => {
    const cashUp = summarizeCashUp(
      [
        { sellerId: 7, seller: 'Ana', method: 'cash', orders: 3, amount: 105000 },
        { sellerId: 7, seller: 'Ana', method: 'terminal', orders: 1, amount: 35000 },
        { sellerId: 9, seller: 'Beto', method: 'cash', orders: 2, amount: 50000 },
      ],
      [
        { sellerId: 7, seller: 'Ana', tierName: 'General', tickets: 3 },
        { sellerId: 7, seller: 'Ana', tierName: 'VIP', tickets: 1 },
        { sellerId: 9, seller: 'Beto', tierName: 'General', tickets: 2 },
      ],
    );

    expect(cashUp.sellers.map((s) => s.seller)).toEqual(['Ana', 'Beto']);
    expect(cashUp.sellers[0]).toMatchObject({ sales: 4, tickets: 4, cash: 105000, terminal: 35000, total: 140000 });
    expect(cashUp.sellers[0].tiers).toEqual([
      { name: 'General', tickets: 3 },
      { name: 'VIP', tickets: 1 },
    ]);
    expect(cashUp.totals).toEqual({ sales: 6, tickets: 6, cash: 155000, terminal: 35000, total: 190000 });
  });

  it('keeps sales from a removed account as their own block', () => {
    const cashUp = summarizeCashUp(
      [{ sellerId: null, seller: 'Sin nombre', method: 'cash', orders: 1, amount: 20000 }],
      [{ sellerId: null, seller: 'Sin nombre', tierName: 'General', tickets: 1 }],
    );
    expect(cashUp.sellers).toHaveLength(1);
    expect(cashUp.totals.cash).toBe(20000);
  });

  it('is empty before the first sale', () => {
    expect(summarizeCashUp([], [])).toEqual({
      sellers: [],
      totals: { sales: 0, tickets: 0, cash: 0, terminal: 0, total: 0 },
    });
  });
});
