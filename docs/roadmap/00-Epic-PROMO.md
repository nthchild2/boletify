# Epic: Promo Codes

**Epic ID:** PRO
**Status:** 🟡 In Progress

---

## Overview

Promo code engine for organiser-created discounts: flat MXN or percentage discounts with optional usage limits and expiry dates. Promo codes are validated at checkout and applied before payment intent creation.

Phase 2 refs: O6 (promo code creation), § 9 (promotions & discounts), B2 (checkout — promo code at cart).

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| PRO-001 | Promo Code Validation (Checkout) | 🟡 In Progress |
| PRO-002 | Promo Code Creation & Management | 🟡 In Progress |

---

## Current State (2026-11-30)

- **Organiser:** "Códigos" tab on the event page (`apps/web/app/org/events/[id]/promo-panel.tsx`, tRPC `promoCodes`): create % or flat codes with max uses and expiry, see uses / max, turn codes on/off, delete unused ones.
- **Checkout:** "¿Tienes un código de descuento?" checks the code with `orders.previewPromo`; `orders.createCheckout` re-checks it, claims a use atomically and stores `promoCodeId` / `discountAmount` on the order.
- **Fees:** 5 % + MXN 10 on each ticket's discounted price, the MXN 10 waived at MXN 100 or less (`packages/api/src/lib/fees.ts`). The example below comes out at a MXN 48 fee and MXN 608 total in code. Procedures are named differently from the API table below.
- **Not built:** separate expired/exhausted error messages (one generic message), suggested code names, and free orders: a code that brings the total to MXN 0 (or under MXN 10) is refused for now.

---

## Promo Code Mechanics

### Types

| Type | Description | Example |
|------|-------------|---------|
| `flat` | Fixed MXN discount per ticket | MXN 50 off |
| `percentage` | Percentage off ticket price | 20% off |

### Constraints

| Field | Type | Description |
|-------|------|-------------|
| `maxUses` | number (optional) | Total uses allowed across all buyers |
| `usedCount` | number | How many times used so far |
| `expiresAt` | datetime (optional) | Expiry date; codes are invalid after this |
| `eventId` | UUID | Each code is tied to a specific event |

### Validation Rules

1. Code must exist and be active (not expired)
2. `usedCount < maxUses` (if `maxUses` is set)
3. Current date < `expiresAt` (if set)
4. Code belongs to the event being purchased
5. Discount cannot exceed ticket price (no negative totals)

### Fee Calculation with Promo

When a promo code is applied:

```
Subtotal:        MXN 700   (2× MXN 350)
Promo (20% off): -MXN 140
Cargo por servicio: MXN 45  (5% + MXN 10 per remaining ticket)
─────────────────────────────
Total:           MXN 605
```

Service fee is calculated on the post-discount subtotal. Organiser absorbs the promo discount (not Boletify).

---

## API Endpoints

| Endpoint | Procedure | Notes |
|----------|-----------|-------|
| Validate code | `promo.validate` | Called on checkout page as buyer types |
| Create code | `promo.create` | Organiser creates in event management UI |
| List codes | `promo.list` | Organiser views all codes for an event |

---

## Dependencies

- `@boletify/api` — `promoCodesRouter` (`list`, `create`, `update`, `delete`) and `orders.previewPromo`; there was no `promoRouter` stub
- `@boletify/db` — `promoCodes` table (Phase 4 § 4.1 ERD)
- `apps/web` — checkout promo input and the organiser "Códigos" tab live in the app (there is no `@boletify/screens` package)
- No `@boletify/features` package; the checkout form calls tRPC directly
- `@boletify/api` — `orders.createCheckout` accepts `promoCode` and applies the discount before creating the PaymentIntent

---

## Notes

- Promo codes are case-insensitive (stored and validated as uppercase).
- When a promo is applied, the `order.discountAmt` and `order.promoCodeId` fields must be stored on the order record for audit and reporting.
- Organisers should see a list of all their promo codes per event, including current usage count and status (active / expired / exhausted).
- Consider adding a "first-time buyer" promo code type (auto-generated) as a future enhancement — not in MVP scope.
