# PAY-001: Stripe Card Payment Flow

**Epic:** Payments
**Ticket ID:** PAY-001
**Type:** feature
**Status:** ✅ Done

---

## Description

Implement the complete Stripe card payment flow: create PaymentIntent server-side, collect card details client-side via Stripe Elements (PCI SAQ-A compliant), confirm payment, and trigger order confirmation on success.

Phase 2 refs: B5 (card payment), Phase 4 § 8.2 (Stripe integration detail), § 8.4 (fee calculation).

---

## Acceptance Criteria

- [x] **AC1:** When buyer selects "Card" payment method, Stripe Elements (card number, expiry, CVC) are rendered in the checkout form. — _Built as: card is the only method, so there's no picker; Stripe's Payment Element appears after "Continuar al pago"_
- [x] **AC2:** On form submission, `stripe.confirmCardPayment(clientSecret)` is called with the PaymentIntent client secret. — _Built as: `stripe.confirmPayment({ elements, confirmParams: { return_url } })` (Payment Element API), returning to `/order/[orderNumber]`_
- [x] **AC3:** On payment success, buyer sees a confirmation screen and receives a confirmation email with QR tickets.
- [x] **AC4:** On payment failure (declined card, insufficient funds), the buyer sees a clear error message and can retry with the same or different card. The order (with inventory hold) is preserved. — _Built as: Stripe's error shows inline and the buyer can pay again on the same PaymentIntent while the 30-minute hold lasts_
- [x] **AC5:** The service fee is shown clearly at checkout: "Cargo por servicio: MXN XX" (calculated per Phase 4 § 8.4).
- [x] **AC6:** The inventory hold (increment `TicketTier.sold`) is only released on payment failure or OXXO expiry — not on page navigation. — _Built as: a declined card keeps the hold; it's released after 30 unpaid minutes, on "← Cambiar boletos", or when Stripe cancels the PaymentIntent. Navigating away doesn't release it_
- [x] **AC7:** The idempotency key on the PaymentIntent prevents duplicate charges on network retry. — _Built as: `idempotencyKey: order-<id>-intent` on `paymentIntents.create`_

---

## Implementation Status (2026-11-30)

- **Built in:** `c5e533c` Add Stripe card checkout with ticket holds and QR tickets (plus `a30aa10` for the confirmation email, `d5a78c2` for promo discounts)
- **Code:** `apps/web/app/checkout/[eventId]/checkout-form.tsx`, `apps/web/app/order/[orderNumber]/page.tsx`, `packages/api/src/lib/checkout.ts`, `packages/api/src/lib/fees.ts`, `packages/api/src/routers/orders.ts`
- **Differs from plan:**
  - One tRPC mutation, `orders.createCheckout`, reserves tickets, creates the pending order and the PaymentIntent. No `paymentRouter`, no `orders.idempotencyKey` column, and no `payments` row until the payment succeeds or fails.
  - Guest checkout (name + email, no account). Holds last 30 minutes; expired holds are released when the event, checkout or event-list pages read availability (no cron; see TKT-003).
  - No Stripe Connect: charges land on the platform account with `transfer_group` = order number; no `application_fee_amount` / `transfer_data`.
  - No native card form: the Expo app opens the web checkout. `apps/mobile`, `@boletify/screens` and `@boletify/features` don't exist.
  - Publishable key is `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. Free orders and totals under MXN 10 are refused for now.
- **Left to do:** Nothing from the ACs. Open: routing money to organisers (Stripe Connect), and sweeping stale holds without waiting for the next checkout (see TKT-003).

---

## Figma Link

[Placeholder]

---

## Technical Notes

### Payment Flow (Card)

```
1. Buyer selects tickets → tRPC order.create → hold inventory (increment sold)
2. Client calls tRPC payment.createIntent:
   - Server creates Stripe PaymentIntent:
     amount: totalAmount (MXN cents)
     currency: 'mxn'
     payment_method_types: ['card']
     application_fee_amount: serviceFee (MXN cents)  ← Boletify's cut
     transfer_data: { destination: organiser.stripeAccountId }
     idempotency_key: order.idempotencyKey
     metadata: { orderId, eventId }
   - Returns clientSecret to browser
3. Client calls stripe.confirmCardPayment(clientSecret) with card details
4. Stripe fires webhook → /api/webhooks/stripe:
   - Verify signature
   - Find order by metadata.orderId
   - Set Order.status = 'confirmed'
   - Generate QR tickets (see TKT-002)
   - Send confirmation email (see NTF-001)
```

### API Changes
- `packages/api/src/routers/payment.ts` — `createIntent` needs full implementation _(built as `orders.createCheckout` in `packages/api/src/routers/orders.ts`)_
- `packages/api/src/routers/order.ts` — `create` needs atomic inventory hold _(built in `packages/api/src/lib/checkout.ts`)_

### Database Changes
- `orders` table: `idempotencyKey` column (unique, nullable)
- `payments` table: insert record on PaymentIntent creation

### Stripe Elements (Web)

```typescript
// apps/web/components/payment/CardPaymentForm.tsx
import { CardElement, useStripe, useElements };
// PCI SAQ-A: card details go directly to Stripe, never touch our server
```

### Stripe Elements (Mobile)

```typescript
// apps/mobile/components/payment/CardPaymentForm.tsx
// Stripe React Native SDK with CardField component
import { CardField } from '@stripe/stripe-react-native';
```

### Environment Variables
- [x] `STRIPE_SECRET_KEY` — Server-side Stripe API key
- [x] `STRIPE_PUBLISHABLE_KEY` — Client-side (web + mobile) _(named `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`; web only)_
- [x] `STRIPE_WEBHOOK_SECRET` — For webhook signature verification

### Packages Touched
- [ ] `@boletify/api` — `paymentRouter.createIntent`, `orderRouter.create`
- [x] `@boletify/db` — `orders`, `payments`, `ticketTiers` tables
- [x] `apps/web` — Stripe Elements form, webhook handler at `/api/webhooks/stripe/route.ts`
- [ ] `apps/mobile` — Stripe React Native card field
- [ ] `@boletify/screens` — checkout screen (wires up payment form)
- [ ] `@boletify/features` — `useCheckout`, `usePayment` hooks

---

## Dependencies

- EVT-001 (event creation) — event must exist before tickets can be purchased
- TKT-002 (QR generation) — called by webhook on payment confirmation
- NTF-001 (confirmation email) — triggered by webhook on payment confirmation
- `@boletify/api` — webhook handler infrastructure

---

## Notes

- PCI SAQ-A compliance: card details NEVER touch Boletify servers. Stripe Elements / CardField sends directly to Stripe. This is architecturally enforced — no code change needed, just verify the implementation.
- `application_fee_amount` and `transfer_data.destination` require the organiser to have a Stripe Connect account set up (ORG-001). If not set up, card payments for that event's organiser should fall back to Boletify receiving the funds directly.
- The idempotency key on the PaymentIntent must match the `order.idempotencyKey` to prevent duplicate charges if the client retries.
- Inventory hold: `TicketTier.sold` is incremented atomically in `order.create`. If payment fails, the order is cancelled and `sold` is decremented.
