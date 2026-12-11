import { describe, expect, it } from 'vitest';
import { connectFieldsFromAccount, connectStatus, isPayoutDue, organiserPayoutAmount } from './payouts';

describe('connectStatus', () => {
  it('is not_started without an account', () => {
    expect(connectStatus({ stripeConnectId: null, stripeDetailsSubmitted: false, stripePayoutsEnabled: false })).toBe(
      'not_started',
    );
  });

  it('is incomplete until details are in and payouts are on', () => {
    expect(connectStatus({ stripeConnectId: 'acct_1', stripeDetailsSubmitted: true, stripePayoutsEnabled: false })).toBe(
      'incomplete',
    );
    expect(connectStatus({ stripeConnectId: 'acct_1', stripeDetailsSubmitted: false, stripePayoutsEnabled: true })).toBe(
      'incomplete',
    );
  });

  it('is enabled when both are true', () => {
    expect(connectStatus({ stripeConnectId: 'acct_1', stripeDetailsSubmitted: true, stripePayoutsEnabled: true })).toBe(
      'enabled',
    );
  });
});

describe('connectFieldsFromAccount', () => {
  it('needs the transfers capability active, not only payouts_enabled', () => {
    expect(
      connectFieldsFromAccount({ details_submitted: true, payouts_enabled: true, capabilities: { transfers: 'pending' } }),
    ).toEqual({ stripeDetailsSubmitted: true, stripePayoutsEnabled: false });
    expect(
      connectFieldsFromAccount({ details_submitted: true, payouts_enabled: true, capabilities: { transfers: 'active' } }),
    ).toEqual({ stripeDetailsSubmitted: true, stripePayoutsEnabled: true });
  });

  it('treats missing fields as false', () => {
    expect(connectFieldsFromAccount({})).toEqual({ stripeDetailsSubmitted: false, stripePayoutsEnabled: false });
  });
});

describe('organiserPayoutAmount', () => {
  it('is ticket revenue minus discount minus the processing fee', () => {
    // 2 x $350 with $50 off, Stripe took $28.40
    expect(organiserPayoutAmount({ subtotal: 70000, discountAmount: 5000 }, 2840)).toBe(70000 - 5000 - 2840);
  });

  it('keeps the service fee out of the payout', () => {
    // The buyer paid $374.50; the organiser gets $350 less Stripe's fee, not the $24.50 fee.
    expect(organiserPayoutAmount({ subtotal: 35000, discountAmount: 0 }, 1650)).toBe(33350);
  });

  it('never goes negative', () => {
    expect(organiserPayoutAmount({ subtotal: 1000, discountAmount: 900 }, 500)).toBe(0);
  });

  it('treats a missing discount as zero', () => {
    expect(organiserPayoutAmount({ subtotal: 10000, discountAmount: null }, 0)).toBe(10000);
  });
});

describe('isPayoutDue', () => {
  const base = { subtotal: 10000, discountAmount: 0 };
  it('only for paid orders not yet transferred', () => {
    expect(isPayoutDue({ ...base, status: 'paid', payoutStatus: 'pending' })).toBe(true);
    expect(isPayoutDue({ ...base, status: 'paid', payoutStatus: 'sending' })).toBe(false);
    expect(isPayoutDue({ ...base, status: 'paid', payoutStatus: 'sent' })).toBe(false);
    expect(isPayoutDue({ ...base, status: 'pending', payoutStatus: 'pending' })).toBe(false);
    expect(isPayoutDue({ ...base, status: 'expired', payoutStatus: 'pending' })).toBe(false);
  });
});
