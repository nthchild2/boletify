# TKT-001: My Tickets List

**Epic:** Tickets
**Ticket ID:** TKT-001
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Display the buyer's purchased tickets in a list view: upcoming events (with QR codes) and past events (read-only). Tickets are accessible to logged-in buyers and via magic link for guest purchasers.

Phase 2 refs: B9 (My Tickets page), B3 (guest checkout), Phase 4 § 7.4 (magic link session).

---

## Acceptance Criteria

- [x] **AC1:** Logged-in buyer sees all their purchased tickets (from all events) on the My Tickets page. — _Built as: paid orders matched by the account's email, so guest purchases show up after signing up with the same address_
- [x] **AC2:** Tickets are grouped by status: "Próximos" (upcoming events) and "Pasados" (past events). Sort ascending by event date. — _Built as: tabs on web, sections on native; upcoming soonest first, past most recent first. An event counts as past 12h after it starts_
- [ ] **AC3:** Each ticket card shows: event name, date/time, venue, ticket tier name, QR code thumbnail.
- [x] **AC4:** Tapping/clicking a ticket opens the full-screen QR display page. — _Built as: one card per order; "Ver boletos →" opens `/tickets/[orderNumber]`, a swipeable full-screen QR viewer with wake lock (native: same view in-app)_
- [x] **AC5:** Guest buyer (via magic link) can access their tickets without logging in — scoped to their email only. — _Built as: web only; a one-time 30-minute email link sets a signed 30-day cookie. The native app needs sign-in_
- [x] **AC6:** Past event tickets show a "Este evento ya pasó" badge and no QR display. — _Built as: past orders sit in the "Pasados" tab, dimmed, with no link to the QR; there's no badge text_
- [x] **AC7:** Cancelled tickets are shown with a "Cancelado" badge and no QR. — _Built as: the QR viewer fades the code and overlays CANCELADO (also YA SE USÓ / REEMBOLSADO); unpaid or expired orders aren't listed at all_
- [x] **AC8:** Both web and mobile render the shared `MyTicketsScreen` from `@boletify/screens`. — _Built as: separate web and native screens on the same data (`listOrdersForEmail`); `@boletify/screens` doesn't exist_

---

## Implementation Status (2026-11-30)

- **Built in:** `a30aa10` Deliver tickets: confirmation email, Mis boletos and QR viewer
- **Code:** `apps/web/app/tickets/page.tsx`, `apps/web/app/tickets/[orderNumber]/page.tsx`, `apps/web/app/tickets/[orderNumber]/qr-viewer.tsx`, `apps/web/lib/ticket-session.ts`, `apps/web/app/api/tickets/route.ts`, `apps/native/app/(tabs)/tickets.tsx`, `packages/api/src/lib/tickets.ts`
- **Differs from plan:**
  - Web route is `/tickets`, not `(buyer)/my-tickets`. No `ticketRouter.getMyTickets`: the web page calls `listOrdersForEmail()` directly and native uses `GET /api/tickets` (Bearer token).
  - Cards are per order (tier summary, "2 boletos · General"), not per ticket.
  - Guest links are stored hashed in `verification_tokens` and redeemed by a POST (`/tickets/acceso`) so mail scanners can't use them up.
  - The order's own signed link from the confirmation email (`/tickets/[orderNumber]?k=…`) also opens the QR viewer without signing in.
- **Left to do:** QR thumbnail on the list cards (AC3). Everything else is in place.

---

## Figma Link

[Placeholder]

---

## Technical Notes

### API Changes
- `packages/api/src/routers/ticket.ts` — `getMyTickets` query needs full implementation _(no ticket router; built as `listOrdersForEmail` in `packages/api/src/lib/tickets.ts`)_
- Filter by `tickets.holderEmail` if accessed via magic link session

### Query Logic

```typescript
// getMyTickets returns tickets with event info
const tickets = await db.query.tickets.findMany({
  where: eq(tickets.userId, ctx.session.user.id), // or holderEmail for magic link
  with: {
    event: true, // join event data
  },
  orderBy: asc(events.date),
});

// Group client-side: upcoming vs past
const today = new Date();
const upcoming = tickets.filter(t => new Date(t.event.date) >= today);
const past = tickets.filter(t => new Date(t.event.date) < today);
```

### Magic Link Session

When accessed via magic link, the session is scoped to `holderEmail` only. The query filters tickets by email, not userId.

### Packages Touched
- [ ] `@boletify/api` — `ticketRouter.getMyTickets`
- [ ] `@boletify/screens` — `MyTicketsScreen` (already exists as shell; wire up to tRPC) _(package doesn't exist)_
- [ ] `@boletify/features` — `useMyTickets` hook
- [ ] `apps/web` — route at `(buyer)/my-tickets/page.tsx`
- [ ] `apps/mobile` — route at `(buyer)/my-tickets/index.tsx`

---

## Dependencies

- PAY-001 (Stripe payment) — tickets are issued after payment confirmation
- TKT-002 (QR generation) — QR thumbnails displayed on ticket cards
- AUTH-002 (magic link) — guest access to My Tickets

---

## Notes

- If a buyer has multiple tickets for the same event, group them: "2 boletos para [Event Name]" with individual QR buttons.
- The QR thumbnail on ticket cards should be small (80×80px) — full QR is shown on the detail page.
- Empty state: "Aún no tienes boletos. Explora eventos" with a link to the discovery feed.
- Loading state: skeleton cards while fetching tickets.
