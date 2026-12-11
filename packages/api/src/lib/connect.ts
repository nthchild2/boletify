/**
 * Organiser payouts with Stripe Connect (PAY-005).
 *
 * 1. The organiser opens Ajustes → Cobros and starts onboarding: we create a
 *    Stripe Express account for them (once) and send them to Stripe's hosted
 *    onboarding, where Stripe collects their RFC, CLABE and ID.
 * 2. When they come back (or Stripe sends account.updated), we mirror
 *    details_submitted / payouts_enabled onto organiser_profiles.
 * 3. Every paid order gets a transfer to the organiser's account for the
 *    ticket revenue minus Stripe's processing fee (payouts.ts). Orders paid
 *    before onboarding finished wait as payout_status = 'pending' and go out
 *    as soon as the account is enabled.
 *
 * Transfers use source_transaction, so Stripe only moves the money once the
 * buyer's charge has settled, and an idempotency key per order, so retries
 * never pay twice. Use test-mode keys (sk_test_…) until going live.
 */

import type Stripe from 'stripe';
import { and, eq, isNull } from 'drizzle-orm';
import { db, events, orders, organiserProfiles, users } from '@boletify/db';
import { getStripe } from './stripe';
import { appUrl } from './app-url';
import { getOrganiserId } from './organiser';
import { connectFieldsFromAccount, connectStatus, isPayoutDue, organiserPayoutAmount, type ConnectStatus } from './payouts';

export class ConnectError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'FORBIDDEN' | 'PRECONDITION_FAILED',
    message: string,
  ) {
    super(message);
    this.name = 'ConnectError';
  }
}

async function loadProfile(userId: number) {
  const [row] = await db
    .select({ profile: organiserProfiles, email: users.email })
    .from(organiserProfiles)
    .innerJoin(users, eq(users.id, organiserProfiles.userId))
    .where(eq(organiserProfiles.userId, userId))
    .limit(1);
  if (!row) {
    // Team members (admin, door) can't see or change where the money goes.
    if (await getOrganiserId(userId, 'door')) {
      throw new ConnectError('FORBIDDEN', 'Solo el dueño de la cuenta ve y configura los cobros.');
    }
    throw new ConnectError('NOT_FOUND', 'No tienes un perfil de organizador');
  }
  return row;
}

// ---------------------------------------------------------------------------
// Onboarding
// ---------------------------------------------------------------------------

export type PayoutSettings = {
  status: ConnectStatus;
  /** Paid orders whose money hasn't been sent to the organiser yet. */
  pendingOrders: number;
  pendingAmount: number;
  sentAmount: number;
};

export async function getPayoutSettings(userId: number): Promise<PayoutSettings> {
  const { profile } = await loadProfile(userId);
  const rows = await db
    .select({
      status: orders.status,
      payoutStatus: orders.payoutStatus,
      subtotal: orders.subtotal,
      discountAmount: orders.discountAmount,
      paymentProcessingFee: orders.paymentProcessingFee,
      organiserPayout: orders.organiserPayout,
    })
    .from(orders)
    .innerJoin(events, eq(events.id, orders.eventId))
    .where(and(eq(events.organiserId, profile.id), eq(orders.status, 'paid')));

  let pendingOrders = 0;
  let pendingAmount = 0;
  let sentAmount = 0;
  for (const o of rows) {
    if (o.payoutStatus === 'sent') sentAmount += o.organiserPayout ?? 0;
    else if (isPayoutDue(o)) {
      pendingOrders += 1;
      pendingAmount += organiserPayoutAmount(o, o.paymentProcessingFee);
    }
  }
  return { status: connectStatus(profile), pendingOrders, pendingAmount, sentAmount };
}

/** Create the organiser's Express account if needed and return a Stripe onboarding URL. */
export async function startPayoutOnboarding(userId: number): Promise<string> {
  const stripe = getStripe();
  const { profile, email } = await loadProfile(userId);

  let accountId = profile.stripeConnectId;
  if (!accountId) {
    const account = await stripe.accounts.create(
      {
        country: 'MX',
        email,
        controller: {
          // Express: Stripe hosts onboarding and the organiser's payout dashboard;
          // Boletify pays Stripe's fees and covers negative balances.
          stripe_dashboard: { type: 'express' },
          fees: { payer: 'application' },
          losses: { payments: 'application' },
        },
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_profile: { name: profile.organiserName },
        metadata: { organiserProfileId: String(profile.id) },
      },
      { idempotencyKey: `connect-account-${profile.id}` },
    );
    // Only store it if no other request stored one meanwhile.
    const saved = await db
      .update(organiserProfiles)
      .set({ stripeConnectId: account.id, updatedAt: new Date() })
      .where(and(eq(organiserProfiles.id, profile.id), isNull(organiserProfiles.stripeConnectId)))
      .returning({ id: organiserProfiles.stripeConnectId });
    if (saved.length === 1) accountId = account.id;
    else {
      const { profile: fresh } = await loadProfile(userId);
      accountId = fresh.stripeConnectId;
    }
  }
  if (!accountId) throw new Error('Connect account id missing after create');

  const base = appUrl();
  const link = await stripe.accountLinks.create({
    account: accountId,
    type: 'account_onboarding',
    refresh_url: `${base}/org/settings?cobros=reintentar`,
    return_url: `${base}/org/settings?cobros=listo`,
  });
  return link.url;
}

/** Link to the organiser's Stripe Express dashboard (payout history, bank account). */
export async function payoutDashboardUrl(userId: number): Promise<string> {
  const { profile } = await loadProfile(userId);
  if (!profile.stripeConnectId || connectStatus(profile) !== 'enabled') {
    throw new ConnectError('PRECONDITION_FAILED', 'Primero termina de configurar tus cobros.');
  }
  const link = await getStripe().accounts.createLoginLink(profile.stripeConnectId);
  return link.url;
}

/** Re-read the account from Stripe (after onboarding), then send any waiting payouts. */
export async function refreshPayoutAccount(userId: number): Promise<PayoutSettings> {
  const { profile } = await loadProfile(userId);
  if (profile.stripeConnectId) {
    const account = await getStripe().accounts.retrieve(profile.stripeConnectId);
    await syncConnectedAccount(account);
  }
  return getPayoutSettings(userId);
}

/** account.updated webhook: mirror the account and release waiting payouts. */
export async function syncConnectedAccount(account: Stripe.Account): Promise<void> {
  const fields = connectFieldsFromAccount(account);
  const [profile] = await db
    .update(organiserProfiles)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(organiserProfiles.stripeConnectId, account.id))
    .returning({ id: organiserProfiles.id });
  if (profile && fields.stripeDetailsSubmitted && fields.stripePayoutsEnabled) {
    await sendPendingPayouts(profile.id);
  }
}

// ---------------------------------------------------------------------------
// Transfers
// ---------------------------------------------------------------------------

export type PayoutResult = 'sent' | 'waiting_for_account' | 'not_due' | 'fee_unknown';

/**
 * Send the organiser's share of one paid order. Safe to call any number of
 * times: only an order still 'pending' is claimed, and the transfer carries
 * an idempotency key per order.
 */
export async function payOrganiser(orderId: number): Promise<PayoutResult> {
  const [row] = await db
    .select({ order: orders, profile: organiserProfiles })
    .from(orders)
    .innerJoin(events, eq(events.id, orders.eventId))
    .innerJoin(organiserProfiles, eq(organiserProfiles.id, events.organiserId))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!row || !isPayoutDue(row.order)) return 'not_due';
  const { order, profile } = row;
  if (!profile.stripeConnectId || connectStatus(profile) !== 'enabled') return 'waiting_for_account';
  if (!order.paymentIntentId) return 'not_due';

  const stripe = getStripe();
  const intent = await stripe.paymentIntents.retrieve(order.paymentIntentId, {
    expand: ['latest_charge.balance_transaction'],
  });
  const charge = intent.latest_charge as Stripe.Charge | null;
  const balance = charge?.balance_transaction as Stripe.BalanceTransaction | null;
  if (!charge || balance?.fee == null) return 'fee_unknown';

  const amount = organiserPayoutAmount(order, balance.fee);

  // Claim the order so two callers can't both send it.
  const claimed = await db
    .update(orders)
    .set({ payoutStatus: 'sending', paymentProcessingFee: balance.fee, updatedAt: new Date() })
    .where(and(eq(orders.id, order.id), eq(orders.payoutStatus, 'pending')))
    .returning({ id: orders.id });
  if (claimed.length === 0) return 'not_due';

  try {
    let transferId: string | null = null;
    if (amount > 0) {
      const transfer = await stripe.transfers.create(
        {
          amount,
          currency: 'mxn',
          destination: profile.stripeConnectId,
          source_transaction: charge.id,
          transfer_group: order.orderNumber,
          description: `Boletos ${order.orderNumber}`,
          metadata: { orderId: String(order.id), orderNumber: order.orderNumber },
        },
        { idempotencyKey: `payout-order-${order.id}` },
      );
      transferId = transfer.id;
    }
    await db
      .update(orders)
      .set({ payoutStatus: 'sent', organiserPayout: amount, stripeTransferId: transferId, updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return 'sent';
  } catch (err) {
    // Put it back so the next call retries (same idempotency key: no double transfer).
    await db
      .update(orders)
      .set({ payoutStatus: 'pending', updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.payoutStatus, 'sending')));
    throw err;
  }
}

/** Send every waiting payout for one organiser (after their account is enabled). */
export async function sendPendingPayouts(organiserProfileId: number): Promise<number> {
  const due = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(events, eq(events.id, orders.eventId))
    .where(
      and(eq(events.organiserId, organiserProfileId), eq(orders.status, 'paid'), eq(orders.payoutStatus, 'pending')),
    )
    .limit(200);

  let sent = 0;
  for (const { id } of due) {
    try {
      if ((await payOrganiser(id)) === 'sent') sent += 1;
    } catch (err) {
      console.error('[connect] payout failed', id, err);
    }
  }
  return sent;
}

/** Best effort: never let a payout problem break the buyer's paid order. */
export async function payOrganiserSafely(orderId: number): Promise<void> {
  try {
    await payOrganiser(orderId);
  } catch (err) {
    console.error('[connect] payout failed; it stays pending and is retried later', orderId, err);
  }
}
