import { describe, expect, it, vi } from 'vitest';
import { HOLD_MINUTES, holdCutoff, holdExpiresAt, releaseHold, releaseHolds, type HoldReleaseDeps } from './holds';

type Intent = { id: string; status: string };

/** Stripe-like fakes: cancel works once, then throws like Stripe does for a non-cancelable intent. */
function fakeDeps(intents: Record<string, Intent['status']> = {}, expired = new Set<number>()) {
  const status = new Map(Object.entries(intents));
  const deps = {
    cancelIntent: vi.fn(async (id: string) => {
      const s = status.get(id);
      if (s === 'succeeded' || s === 'processing' || s === 'canceled') {
        throw new Error(`You cannot cancel this PaymentIntent because it has a status of ${s}.`);
      }
      status.set(id, 'canceled');
    }),
    retrieveIntent: vi.fn(async (id: string): Promise<Intent> => ({ id, status: status.get(id) ?? 'canceled' })),
    markPaid: vi.fn(async (_intent: Intent) => undefined),
    // Mirrors "UPDATE orders SET status = 'expired' WHERE id = ? AND status = 'pending'".
    expireOrder: vi.fn(async (orderId: number) => {
      if (expired.has(orderId)) return false;
      expired.add(orderId);
      return true;
    }),
    onError: vi.fn(),
  } satisfies HoldReleaseDeps<Intent>;
  return { deps, expired };
}

describe('hold timing', () => {
  const created = new Date('2026-11-30T20:00:00Z');

  it('holds tickets for HOLD_MINUTES', () => {
    expect(HOLD_MINUTES).toBe(30);
    expect(holdExpiresAt(created)).toEqual(new Date('2026-11-30T20:30:00Z'));
  });

  it('treats orders created before the cutoff as expired', () => {
    expect(holdCutoff(new Date('2026-11-30T20:30:00Z'))).toEqual(created);
  });
});

describe('releaseHold', () => {
  it('returns the tickets of an order that never got a PaymentIntent', async () => {
    const { deps } = fakeDeps();
    await expect(releaseHold({ id: 1, paymentIntentId: null }, deps)).resolves.toBe(true);
    expect(deps.cancelIntent).not.toHaveBeenCalled();
    expect(deps.expireOrder).toHaveBeenCalledWith(1);
  });

  it('cancels the PaymentIntent before returning the tickets', async () => {
    const { deps } = fakeDeps({ pi_1: 'requires_payment_method' });
    await expect(releaseHold({ id: 1, paymentIntentId: 'pi_1' }, deps)).resolves.toBe(true);
    expect(deps.cancelIntent).toHaveBeenCalledWith('pi_1');
    expect(deps.cancelIntent.mock.invocationCallOrder[0]).toBeLessThan(deps.expireOrder.mock.invocationCallOrder[0]);
  });

  it('marks a late payment as paid instead of releasing it', async () => {
    const { deps } = fakeDeps({ pi_1: 'succeeded' });
    await expect(releaseHold({ id: 1, paymentIntentId: 'pi_1' }, deps)).resolves.toBe(false);
    expect(deps.markPaid).toHaveBeenCalledWith({ id: 'pi_1', status: 'succeeded' });
    expect(deps.expireOrder).not.toHaveBeenCalled();
  });

  it('keeps the hold while the payment is still processing', async () => {
    const { deps } = fakeDeps({ pi_1: 'processing' });
    await expect(releaseHold({ id: 1, paymentIntentId: 'pi_1' }, deps)).resolves.toBe(false);
    expect(deps.markPaid).not.toHaveBeenCalled();
    expect(deps.expireOrder).not.toHaveBeenCalled();
  });

  it('releases an order whose PaymentIntent was already cancelled', async () => {
    const { deps } = fakeDeps({ pi_1: 'canceled' });
    await expect(releaseHold({ id: 1, paymentIntentId: 'pi_1' }, deps)).resolves.toBe(true);
  });

  it('does not count an order someone else already released', async () => {
    const { deps } = fakeDeps({}, new Set([1]));
    await expect(releaseHold({ id: 1, paymentIntentId: null }, deps)).resolves.toBe(false);
  });
});

describe('releaseHolds', () => {
  it('counts only the holds it returned to sale', async () => {
    const { deps } = fakeDeps({ pi_2: 'succeeded', pi_3: 'processing' });
    const released = await releaseHolds(
      [
        { id: 1, paymentIntentId: null },
        { id: 2, paymentIntentId: 'pi_2' },
        { id: 3, paymentIntentId: 'pi_3' },
        { id: 4, paymentIntentId: 'pi_4' },
      ],
      deps,
    );
    expect(released).toBe(2);
  });

  it('keeps going when one order fails, so a bad PaymentIntent cannot block the rest', async () => {
    const { deps } = fakeDeps();
    const broken = new Error('No such payment_intent');
    deps.cancelIntent.mockImplementation(async (id: string) => {
      if (id === 'pi_bad') throw broken;
    });
    deps.retrieveIntent.mockImplementation(async (id: string) => {
      if (id === 'pi_bad') throw broken;
      return { id, status: 'canceled' };
    });

    const released = await releaseHolds(
      [
        { id: 1, paymentIntentId: 'pi_bad' },
        { id: 2, paymentIntentId: 'pi_ok' },
        { id: 3, paymentIntentId: null },
      ],
      deps,
    );

    expect(released).toBe(2);
    expect(deps.expireOrder).not.toHaveBeenCalledWith(1);
    expect(deps.onError).toHaveBeenCalledWith(1, broken);
  });

  it('returns each hold to sale once when two releases run at the same time', async () => {
    const holds = [
      { id: 1, paymentIntentId: 'pi_1' },
      { id: 2, paymentIntentId: null },
      { id: 3, paymentIntentId: 'pi_3' },
    ];
    const expired = new Set<number>();
    const a = fakeDeps({ pi_1: 'requires_payment_method', pi_3: 'requires_payment_method' }, expired);
    // Both runs see the same Stripe state and the same orders table.
    const b = { ...a.deps, expireOrder: a.deps.expireOrder };

    const [first, second] = await Promise.all([releaseHolds(holds, a.deps), releaseHolds(holds, b)]);

    expect(first + second).toBe(3);
    expect(Array.from(expired).sort()).toEqual([1, 2, 3]);
  });
});
