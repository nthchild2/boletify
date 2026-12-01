# TKT-003: Ticket Availability Check

**Epic:** Tickets
**Ticket ID:** TKT-003
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Real-time ticket availability check for event pages and checkout. Ensures buyers always see the latest ticket counts and prevents overselling. Availability is checked at page load and periodically during checkout to detect sold-out races.

Phase 2 refs: B2 (ticket selection & cart), § 8.1 (inventory management).

---

## Acceptance Criteria

- [ ] **AC1:** The event detail page shows real-time availability per tier: "25 de 100 disponibles" with a visual progress bar.
- [x] **AC2:** During checkout, availability is re-checked before payment is initiated. If a tier sells out mid-checkout, the buyer sees "Este tipo de boleto se agotó" and must adjust their cart. — _Built as: `createCheckout` re-checks stock and reserves it atomically; the buyer sees "Solo quedan N boletos de X" or "Se acaban de agotar los boletos de X"_
- [x] **AC3:** Sold-out tiers are visually marked and not selectable. The "Get Tickets" CTA is disabled for sold-out events. — _Built as: checkout marks tiers AGOTADO / NO DISPONIBLE and disables their stepper; the event page shows a disabled "Agotado" button (native: "Venta no disponible")_
- [x] **AC4:** Availability data is cached for no more than 5 seconds to balance freshness with database load. — _Built as: no cache at all; the event and checkout pages read the DB on every request_
- [x] **AC5:** Admin/ organiser viewing their own event sees all tiers regardless of sold-out status. — _Built as: the organiser's Ventas tab on `/org/events/[id]` lists every tier with sold / quantity and a bar (ORG-002)_
- [x] **AC6:** The availability check query is efficient: single query per event, no N+1. — _Built as: one aggregated query on the event page; checkout does one query for the event and one for its tiers_

---

## Implementation Status (2026-11-30)

- **Built in:** `c5e533c` Add Stripe card checkout with ticket holds and QR tickets (sale-status badges predate it)
- **Code:** `packages/api/src/lib/checkout.ts` (`getCheckoutEvent`, `reserveTier`, `releaseStaleHolds`), `packages/api/src/lib/holds.ts`, `apps/web/lib/holds.ts`, `packages/routes/src/sale-status.ts`, `apps/web/app/events/[id]/page.tsx`, `apps/web/app/checkout/[eventId]/checkout-form.tsx`, `apps/native/app/event/[id].tsx`
- **Differs from plan:**
  - No `ticketRouter.getAvailability`; availability comes from `getCheckoutEvent()` and the event page's own SQL.
  - Stock is reserved when checkout starts with a conditional `UPDATE ... WHERE sold + n <= quantity` (the Neon HTTP driver has no interactive transactions), so a paid order can't be oversold and the post-payment refund case doesn't arise.
  - Unpaid holds count as sold for 30 minutes. Expired holds are released when availability is read rather than on a schedule (no cron: it needs no secret, and Vercel Hobby only allows daily crons). The event page, `/api/events/:id` and the checkout page (`getCheckoutEvent`, also used by `createCheckout`) release that event's expired holds before reading. The list views (`/api/events` for the home feed and native app, and `/events`) run one sweep for all events after responding, at most once a minute per server instance, so their badges clear on the next load. Fixed 2026-11-30: before this, holds were only released when a checkout started, so an event whose last tickets sat in abandoned holds stayed "Agotado" and nobody could start the checkout that would free them.
  - Low stock shows as an event-level "ÚLTIMOS" badge (under 10% or under 20 left), not "¡Solo 5 boletos restantes!".
- **Left to do:** Per-tier "N de M disponibles" with a progress bar on the public event page (AC1).

---

## Figma Link

[Placeholder]

---

## Technical Notes

### API Changes
- `packages/api/src/routers/ticket.ts` — `getAvailability` query (already stubbed; needs full implementation) _(no ticket router exists; see Implementation Status)_
- Add cache headers: `Cache-Control: s-maxage=5, stale-while-revalidate=10`

### Query

```typescript
// ticketRouter.getAvailability — already exists in stubs, needs DB implementation
const rows = await ctx.db
  .select({
    id: ticketTiers.id,
    name: ticketTiers.name,
    price: ticketTiers.price,
    quantity: ticketTiers.quantity,
    sold: ticketTiers.sold,
    maxPerOrder: ticketTiers.maxPerOrder,
  })
  .from(ticketTiers)
  .where(eq(ticketTiers.eventId, input.eventId));
```

### Race Condition Prevention

When buyer initiates payment (`order.create`), the server re-checks availability:

```typescript
// In orderRouter.create:
// 1. Fetch current sold counts for all tiers
// 2. Validate requested quantities against available
// 3. If insufficient: throw BAD_REQUEST
// 4. If sufficient: atomic increment (SELECT ... FOR UPDATE)
```

### Packages Touched
- [ ] `@boletify/api` — `ticketRouter.getAvailability`
- [ ] `@boletify/screens` — event detail screen (availability display)
- [ ] `@boletify/features` — `useEventAvailability` hook

---

## Dependencies

- EVT-001 (Event creation) — ticket tiers must exist for availability to be meaningful
- TKT-002 (QR generation) — triggered on order confirmation

---

## Notes

- The "5 second cache" is for the event page (public). Checkout should always re-validate availability server-side before creating the order — cache is not used for that critical path.
- If a race condition occurs post-payment (two people buy the last ticket simultaneously), the losing buyer's payment succeeds but inventory is oversold. Handle this: on webhook confirmation, if `sold > quantity`, initiate an automatic refund and email the buyer: "Lo sentimos, el último boleto ya no estaba disponible."
- Consider adding a "low stock" indicator: "¡Solo 5 boletos restantes!" when availability drops below 10.
