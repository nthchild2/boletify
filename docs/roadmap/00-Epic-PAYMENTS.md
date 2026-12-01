# Epic: Payments

**Epic ID:** PAY
**Status:** 🟡 In Progress

---

## Overview

Full payment integration covering card payments (Stripe), async OXXO cash payments (Stripe), and Mercado Pago wallet checkout. This epic handles the payment flow end-to-end: creating payment intents, processing webhooks, managing async confirmation, and releasing inventory on failure/expiry.

Phase 2 refs: B5 (card), B6 (OXXO), B7 (Mercado Pago), P1 (fee calculation), P2 (OXXO async), P3 (payouts via Stripe Connect).

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| PAY-001 | Stripe Card Payment Flow | ✅ Done |
| PAY-002 | Stripe Webhooks | 🟡 In Progress |
| PAY-003 | OXXO Async Payment (72h hold) | ⬜ Not Started |
| PAY-004 | Mercado Pago Checkout | ⬜ Not Started |

---

## Current State (2026-11-30)

- Card payments work end to end on the web: `/checkout/[eventId]` (Stripe Payment Element, guest name + email, promo codes) → tRPC `orders.createCheckout` → `/api/webhooks/stripe` → `/order/[orderNumber]` with QR codes. Logic is in `packages/api/src/lib/checkout.ts`.
- Fees are computed once in `packages/api/src/lib/fees.ts` (5% + MXN 10 per ticket, flat part waived at MXN 100 or less) and shared by the form and the server. No OXXO fee yet.
- Inventory is reserved at checkout start with an atomic `UPDATE ... WHERE sold + n <= quantity` (no `SELECT ... FOR UPDATE`; the Neon HTTP driver has no interactive transactions). Unpaid card orders hold tickets for 30 minutes; expired holds are released when the event, checkout or event-list pages read availability (see TKT-003).
- The webhook handles `payment_intent.succeeded`, `.payment_failed` and `.canceled`. No refunds (`charge.refunded`) and no Stripe Connect: money stays on the platform account, with `transfer_group` = order number.
- The native app has no payment UI; its buy button opens the web checkout.
- Not started: OXXO (PAY-003), Mercado Pago (PAY-004) and any cron (there's no `vercel.json`). Public pages (`/ayuda`, `/terminos`, `/precios`, organiser signup) already promise OXXO and Mercado Pago.

---

## Shared Technical Foundation

### Fee Calculation (Phase 2 § 8.4, Phase 4 § 8.4)

```typescript
SERVICE_FEE_PERCENT = 0.05    // 5%
SERVICE_FEE_FLAT = 1000        // MXN 10.00 in cents
LOW_PRICE_THRESHOLD = 10000    // MXN 100.00 — flat fee waived at or below this
OXXO_CONVENIENCE_FEE = 1300   // ~MXN 13.00 in cents (passed to buyer)
```

Fee calculation logic must be implemented once (in `@boletify/shared` or `@boletify/api`) and reused by checkout screens in both apps. _(Built in `packages/api/src/lib/fees.ts`; there's no `@boletify/shared`. `OXXO_CONVENIENCE_FEE` isn't implemented yet.)_

### Inventory Management (Phase 4 § 4.3)

- `TicketTier.sold` incremented atomically on order creation
- Decremented on OXXO expiry / refund
- Use Postgres `SELECT ... FOR UPDATE` for concurrent purchase safety _(built as an atomic conditional UPDATE instead; see Current State)_
- OXXO: hold inventory for 72h; cron job releases on expiry

### Payment Status Flow

```
order.create (hold inventory)
  → payment.createIntent / createMpPreference
    → webhook: payment_intent.succeeded / payment.approved
      → confirm order + generate tickets + send email
    → webhook: payment_intent.payment_failed
      → show error, allow retry
  → OXXO only: cron (every 15 min)
      → expired orders → release inventory → send expiry email
```

---

## External Services

| Provider | Purpose |
|----------|---------|
| Stripe | Card + OXXO payments, Connect (payouts), webhooks |
| Mercado Pago | MP wallet + linked card payments |

---

## Dependencies

- `@boletify/api` — `ordersRouter` (`packages/api/src/routers/orders.ts`) and `packages/api/src/lib/{checkout,stripe,fees}.ts`; there's no `paymentRouter`
- `@boletify/db` — `orders`, `payments`, `ticketTiers` tables
- `apps/web/app/checkout/[eventId]/` — checkout page, card only, no payment method picker yet (`@boletify/screens` and `@boletify/features` don't exist; the form calls tRPC hooks directly)
- Vercel Cron for `/api/cron/oxxo-expiry` (not set up; no `vercel.json` yet)
- `.env`: `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` (in `.env.example`); `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` planned for PAY-004

---

## Notes

- OXXO (PAY-003) is the highest-priority payment method — it unlocks the unbanked buyer segment (~40% of target market per Phase 2).
- Mercado Pago (PAY-004) covers MP balance users; it's the second most-used payment method per Phase 2.
- Both payment providers require webhook handlers — PAY-002 (webhooks) is a dependency of PAY-003 and PAY-004.
- Fee display must be transparent at every checkout step (Phase 2 § 6.9 PROFECO moment — this is a competitive differentiator while Ticketmaster's fine is fresh).
