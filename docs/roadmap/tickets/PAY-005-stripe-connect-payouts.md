# PAY-005: Organiser Payouts with Stripe Connect

**Epic:** Payments
**Ticket ID:** PAY-005
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Organisers connect a Stripe Express account from Ajustes → Cobros and receive
the money from their ticket sales in their bank account. Boletify keeps the
service fee (5 % + MXN 10, capped at 7 % of the ticket price).

Money model: separate charges and transfers. The buyer pays the platform; when
an order is paid, the platform transfers ticket revenue (after promo discounts)
minus Stripe's processing fee to the organiser's account, with
`source_transaction` = the buyer's charge.

---

## Acceptance Criteria

- [x] **AC1:** An organiser can start Stripe onboarding from Ajustes and comes back to the same page.
- [x] **AC2:** The account state (details submitted, payouts enabled, transfers active) is mirrored on `organiser_profiles` from `account.updated` and when the organiser comes back.
- [x] **AC3:** Every paid order is transferred once (claim + idempotency key per order).
- [x] **AC4:** Orders paid before onboarding finished wait as `payout_status = 'pending'` and are sent when the account is enabled.
- [x] **AC5:** The service fee never exceeds 7 % of the ticket price.
- [ ] **AC6:** Refunds reverse the transfer (refunds are not built yet).
- [ ] **AC7:** Tested end to end with Stripe test-mode keys and `stripe listen --forward-connect-to`.

---

## Setup

- `STRIPE_CONNECT_WEBHOOK_SECRET`: signing secret of the Connect endpoint `/api/webhooks/stripe-connect` (event `account.updated`).
- Enable Connect in the Stripe dashboard (test mode first) with Express accounts for Mexico.
