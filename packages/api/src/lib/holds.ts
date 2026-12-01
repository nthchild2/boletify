/**
 * Releasing expired card holds (see checkout.ts).
 *
 * Kept free of database and Stripe imports so the decision logic can be unit
 * tested; checkout.ts wires in the real calls. Safe to run concurrently with
 * other releases, the Stripe webhook and new checkouts: Stripe decides whether
 * an order can still be paid, and expireOrder only acts on orders that are
 * still pending (a conditional UPDATE), so each hold is returned once.
 */

/** How long an unpaid card order keeps its tickets reserved. */
export const HOLD_MINUTES = 30;

export function holdExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + HOLD_MINUTES * 60_000);
}

/** Pending orders created before this moment have expired holds. */
export function holdCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - HOLD_MINUTES * 60_000);
}

export type StaleHold = { id: number; paymentIntentId: string | null };

export type HoldReleaseDeps<I extends { status: string }> = {
  cancelIntent: (id: string) => Promise<unknown>;
  retrieveIntent: (id: string) => Promise<I>;
  markPaid: (intent: I) => Promise<void>;
  /** Expire the order if it is still pending; false if it no longer was. */
  expireOrder: (orderId: number) => Promise<boolean>;
  onError?: (orderId: number, err: unknown) => void;
};

/**
 * Return one stale hold's tickets to sale. The PaymentIntent is cancelled
 * first, so a buyer can't pay for an order after its tickets went back on sale.
 * Returns true only if this call released the hold.
 */
export async function releaseHold<I extends { status: string }>(
  order: StaleHold,
  deps: HoldReleaseDeps<I>,
): Promise<boolean> {
  if (order.paymentIntentId) {
    try {
      await deps.cancelIntent(order.paymentIntentId);
    } catch {
      // Cancel fails if the payment already succeeded or is still processing.
      const intent = await deps.retrieveIntent(order.paymentIntentId);
      if (intent.status === 'succeeded') await deps.markPaid(intent);
      if (intent.status !== 'canceled') return false;
    }
  }
  return deps.expireOrder(order.id);
}

/**
 * Release several stale holds. One failing order (e.g. a PaymentIntent Stripe
 * can't find) is reported and skipped so it can't keep the others on hold.
 */
export async function releaseHolds<I extends { status: string }>(
  holds: StaleHold[],
  deps: HoldReleaseDeps<I>,
): Promise<number> {
  let released = 0;
  for (const hold of holds) {
    try {
      if (await releaseHold(hold, deps)) released++;
    } catch (err) {
      deps.onError?.(hold.id, err);
    }
  }
  return released;
}
