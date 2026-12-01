# PAY-002: Stripe Webhooks

**Epic:** Payments
**Ticket ID:** PAY-002
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Implement Stripe webhook handlers to receive and process asynchronous payment events: `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`, and Stripe Connect events. Webhooks are the authoritative source of truth for payment state — never update payment state based solely on client-side confirmation.

Phase 4 refs: § 5.2 (webhook API), § 8.2 (webhook security), § 8.3 (OXXO webhook).

---

## Acceptance Criteria

- [x] **AC1:** `/api/webhooks/stripe` endpoint receives POST requests, verifies Stripe signature using `stripe.webhooks.constructEvent()`, and rejects requests with invalid signatures (returns 400).
- [x] **AC2:** On `payment_intent.succeeded`: find order by `metadata.orderId`, set `Order.status = 'confirmed'`, generate QR tickets, send confirmation email. — _Built as: `markOrderPaid` sets `orders.status = 'paid'` and flips the order's tickets `pending` → `valid` (QR codes are signed at checkout), then sends the email_
- [x] **AC3:** On `payment_intent.payment_failed`: log the failure, notify buyer (optional), keep order in `pending` state for retry. — _Built as: a `failed` row in `payments` with Stripe's error message; no buyer email_
- [ ] **AC4:** On `charge.refunded`: set `Order.status = 'refunded'`, cancel tickets (`status = 'cancelled'`), decrement `TicketTier.sold` to release inventory.
- [ ] **AC5:** On `account.updated` (Stripe Connect): sync organiser's `payoutReady` status from Stripe Connect onboarding state.
- [x] **AC6:** All webhook handlers are idempotent: re-processing the same event produces the same result (check `Payment.stripePaymentIntentId` before processing). — _Built as: conditional updates (`WHERE status = 'pending'`) plus a check on `payments.provider_payment_id` + status; only the call that flips the order to paid sends the email_
- [ ] **AC7:** Mercado Pago webhook (`/api/webhooks/mercadopago`) also uses HMAC signature verification and is handled in a separate route.

---

## Implementation Status (2026-11-30)

- **Built in:** `c5e533c` Add Stripe card checkout with ticket holds and QR tickets
- **Code:** `apps/web/app/api/webhooks/stripe/route.ts`, `packages/api/src/lib/checkout.ts` (`markOrderPaid`, `recordPaymentFailed`, `handleIntentCanceled`)
- **Differs from plan:**
  - Handles `payment_intent.succeeded`, `payment_intent.payment_failed` and `payment_intent.canceled` (expires the order and releases its tickets). Other events get a 200 and are ignored; handler errors return 500 so Stripe retries.
  - The order page (`/order/[orderNumber]`) also calls `markOrderPaid` if the webhook hasn't arrived yet.
  - A payment that succeeds for an already expired/cancelled order is refunded automatically.
  - Logic lives in `packages/api/src/lib/checkout.ts`, not in `paymentRouter` / `orderRouter`.
- **Left to do:** `charge.refunded` (AC4), `account.updated` (AC5, needs Stripe Connect), Mercado Pago webhook (AC7, see PAY-004), `payout.paid` / `payout.failed` (NTF-004).

---

## Figma Link

[Placeholder]

---

## Technical Notes

### Webhook Security

```typescript
// apps/web/app/api/webhooks/stripe/route.ts
import Stripe from 'stripe';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    return new Response('Webhook signature verification failed', { status: 400 });
  }

  // Process event...
}
```

### Idempotency Pattern

```typescript
// For each event type:
const existingPayment = await db.query.payments.findFirst({
  where: eq(payments.stripePaymentIntentId, paymentIntentId),
});
if (existingPayment && existingPayment.status === 'completed') {
  return new Response('Already processed', { status: 200 }); // Idempotent
}
// ... process event
```

### Events to Handle

| Event | Action |
|-------|--------|
| `payment_intent.succeeded` | Confirm order, generate tickets, send email |
| `payment_intent.payment_failed` | Log, optionally notify buyer |
| `payment_intent.canceled` | Release inventory, cancel order |
| `charge.refunded` | Cancel tickets, release inventory, send refund email |
| `account.updated` | Sync Stripe Connect onboarding status |
| `payout.paid` | Trigger payout notification email (NTF-004) |

### Database Changes
- `payments.stripePaymentIntentId` — must be stored on PaymentIntent creation
- `payments.status` — track payment status transitions

### Environment Variables
- [x] `STRIPE_WEBHOOK_SECRET` — Webhook signing secret from Stripe Dashboard

### Packages Touched
- [ ] `apps/web` — `/api/webhooks/stripe/route.ts`, `/api/webhooks/mercadopago/route.ts`
- [ ] `@boletify/api` — `paymentRouter`, `orderRouter` called from webhook handlers
- [x] `@boletify/db` — payment and order status updates
- [ ] TKT-002 — QR ticket generation called from webhook
- [x] NTF-001 — confirmation email called from webhook

---

## Dependencies

- PAY-001 (Stripe card flow) — webhook fires after PaymentIntent is created
- TKT-002 (QR generation) — called from `payment_intent.succeeded` handler
- NTF-001 (confirmation email) — called from `payment_intent.succeeded` handler

---

## Notes

- Webhook endpoint MUST verify the Stripe signature before processing ANY event. Never trust the raw body.
- Use `req.text()` not `req.json()` — Stripe signature verification requires the raw body string.
- Test webhooks locally using the Stripe CLI: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.
- Mercado Pago webhooks use a different signature mechanism (HMAC SHA-256). Implement separately and test with MP sandbox.
- Vercel Cron (for OXXO expiry) is a separate mechanism from webhooks — see PAY-003.
