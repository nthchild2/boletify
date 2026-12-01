# PAY-003: OXXO Async Payment (72h Hold)

**Epic:** Payments
**Ticket ID:** PAY-003
**Type:** feature
**Status:** ⬜ Not Started

---

## Description

Implement OXXO cash payment flow: generate an OXXO payment reference (barcode + reference number) with a 72-hour expiry window, show the reference to the buyer, send the reference via email, and release held inventory when the payment window expires without payment.

This is the highest-priority payment integration — it unlocks the ~40% of buyers who don't have credit cards.

Phase 2 refs: B6 (OXXO payment), Phase 4 § 8.2 (OXXO payment flow), § 8.4 (OXXO convenience fee).

---

## Acceptance Criteria

- [ ] **AC1:** When buyer selects "OXXO" at checkout, a Stripe PaymentIntent is created with `payment_method_types: ['oxxo']` and OXXO billing details (name, email).
- [ ] **AC2:** The OXXO voucher (barcode image URL + reference number) is returned to the client and displayed on a confirmation screen.
- [ ] **AC3:** An email is sent to the buyer with the OXXO reference, barcode image, and instructions (see NTF-002).
- [ ] **AC4:** `TicketTier.sold` is incremented (inventory held) immediately on OXXO order creation — not on payment confirmation.
- [ ] **AC5:** Vercel Cron job (`/api/cron/oxxo-expiry`) runs every 15 minutes and releases inventory for expired OXXO orders (older than 72h, not yet paid).
- [ ] **AC6:** On OXXO payment confirmation (webhook `payment_intent.succeeded`), tickets are generated and the buyer receives a confirmation email with QR tickets (see NTF-003).
- [ ] **AC7:** On OXXO expiry, the buyer receives an "expiry" email (see NTF-002).
- [ ] **AC8:** The OXXO convenience fee (MXN 13) is displayed and added to the buyer's total when OXXO is selected.

---

## Implementation Status (2026-11-30)

Nothing built yet. Checkout is card-only (`allowed_payment_method_types: ['card']` in `packages/api/src/lib/checkout.ts`), though `orders` already has `oxxo_fee`, `oxxo_reference` and `oxxo_expires_at` columns and the card hold/release code there (`expireOrder`, `releaseStaleHolds`) is a natural base for the 72h hold. There's no `vercel.json` or cron route yet.

---

## Figma Link

[Placeholder]

---

## Technical Notes

### OXXO Payment Flow

```
1. Buyer selects OXXO → tRPC order.create → hold inventory
2. tRPC payment.createIntent(method: 'oxxo'):
   - PaymentIntent with payment_method_types: ['oxxo']
   - payment_method_data: { type: 'oxxo', billing_details: { name, email } }
   - Stripe generates OXXO voucher (barcode + reference)
   - Store oxxoReference, oxxoBarcode, oxxoExpiresAt (= now + 72h)
   - Return voucher data to client
3. Client shows OXXO reference screen (Phase 3 § B-07)
4. Send OXXO reference email (NTF-002)
5. Buyer pays at OXXO store → Stripe webhook: payment_intent.succeeded
   - confirm order + issue tickets + send email (NTF-003)
6. Cron (every 15 min): check oxxoExpiresAt < now AND Payment.status = 'pending'
   - Set Order.status = 'expired'
   - Decrement TicketTier.sold (release inventory)
   - Send expiry email (NTF-002)
```

### API Changes
- `packages/api/src/routers/payment.ts` — `createIntent` handles `method: 'oxxo'`
- New cron route: `apps/web/app/api/cron/oxxo-expiry/route.ts`

### Database Changes
- `payments.oxxoReference` — OXXO reference number
- `payments.oxxoBarcode` — OXXO barcode image URL
- `payments.oxxoExpiresAt` — Expiry datetime (now + 72h)
- `orders.status` — 'expired' status for OXXO expiry

### Cron Job Configuration

```typescript
// vercel.json or route-level config
export const runtime = 'edge';
export const dynamic = 'force-dynamic';
// Vercel Cron: every 15 minutes
// Set in vercel.json: { "crons": [{ "path": "/api/cron/oxxo-expiry", "schedule": "*/15 * * * *" }] }
```

### OXXO Convenience Fee

```
Total = subtotal + service fee + MXN 13 OXXO fee
Displayed as: "Cargo OXXO: MXN 13"
Not shown for card or Mercado Pago
```

### Environment Variables
- [ ] `STRIPE_SECRET_KEY` — required for OXXO PaymentIntent
- [ ] `OXXO_EXPIRY_HOURS` = 72 (configurable)

### Packages Touched
- [ ] `@boletify/api` — `paymentRouter.createIntent` (oxxo branch)
- [ ] `apps/web` — cron route `/api/cron/oxxo-expiry`
- [ ] `@boletify/screens` — OXXO reference display screen
- [ ] NTF-002 — OXXO reference and expiry email templates

---

## Dependencies

- PAY-002 (webhooks) — OXXO confirmation comes via webhook
- NTF-002 (OXXO emails) — OXXO reference and expiry emails
- `@boletify/db` — `payments` table with OXXO fields

---

## Notes

- The 72h window starts from when the OXXO PaymentIntent is created, not when the buyer views the reference.
- Race condition: if buyer pays at OXXO store just as the cron fires, the cron will try to expire an already-confirmed order. Handle this by checking `Payment.status = 'pending'` in the cron query — confirmed payments have `status = 'completed'` and are excluded.
- OXXO is a cash payment — there are no chargebacks (cash doesn't "reverse"). This eliminates a major fraud vector.
- The OXXO barcode image is generated by Stripe and returned as a URL. Display it as an image in the reference screen and email.
- Consider showing a countdown timer on the OXXO reference screen: "Tienes 71h 32m para completar tu pago."
