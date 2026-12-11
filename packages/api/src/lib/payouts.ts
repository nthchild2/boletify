/**
 * Organiser payouts, pure part (PAY-005). No database, no Stripe: the
 * Stripe Connect calls live in connect.ts.
 *
 * Money model ("separate charges and transfers"): the buyer pays Boletify,
 * Boletify keeps the service fee, and the organiser gets the ticket revenue
 * (after promo discounts) minus Stripe's processing fee, as a transfer to
 * their Stripe Express account. Stripe then pays it out to their bank.
 */

export type ConnectStatus = 'not_started' | 'incomplete' | 'enabled';

export type ConnectFields = {
  stripeConnectId: string | null;
  stripeDetailsSubmitted: boolean;
  stripePayoutsEnabled: boolean;
};

/** Where the organiser stands with Stripe onboarding. */
export function connectStatus(p: ConnectFields): ConnectStatus {
  if (!p.stripeConnectId) return 'not_started';
  return p.stripeDetailsSubmitted && p.stripePayoutsEnabled ? 'enabled' : 'incomplete';
}

/** The fields we mirror from a Stripe account object. */
export function connectFieldsFromAccount(account: {
  details_submitted?: boolean | null;
  payouts_enabled?: boolean | null;
  capabilities?: { transfers?: string | null } | null;
}): Pick<ConnectFields, 'stripeDetailsSubmitted' | 'stripePayoutsEnabled'> {
  const transfersActive = account.capabilities?.transfers === 'active';
  return {
    stripeDetailsSubmitted: Boolean(account.details_submitted),
    stripePayoutsEnabled: Boolean(account.payouts_enabled) && transfersActive,
  };
}

export type PayoutOrder = {
  status: string;
  payoutStatus: string;
  subtotal: number;
  discountAmount: number | null;
};

/** What the organiser receives for a paid order, in MXN cents. Never negative. */
export function organiserPayoutAmount(order: Pick<PayoutOrder, 'subtotal' | 'discountAmount'>, processingFee: number): number {
  return Math.max(0, order.subtotal - (order.discountAmount ?? 0) - Math.max(0, processingFee));
}

/** A paid order whose transfer hasn't been sent yet. */
export function isPayoutDue(order: PayoutOrder): boolean {
  return order.status === 'paid' && order.payoutStatus === 'pending';
}
