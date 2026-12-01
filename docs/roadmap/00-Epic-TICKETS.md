# Epic: Tickets

**Epic ID:** TKT
**Status:** 🟡 In Progress

---

## Overview

Ticket lifecycle after payment confirmation: listing purchased tickets (My Tickets), QR code generation with HMAC-signed tokens, and real-time availability checks for event pages and checkout. Tickets are issued after payment is confirmed (or immediately for free events).

Phase 2 refs: B8 (order confirmation + QR ticket delivery), B9 (My Tickets page), B10 (free event RSVP), § 8.2 (QR mechanics).

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| TKT-001 | My Tickets List | 🟡 In Progress |
| TKT-002 | QR Code Generation (HMAC-signed) | ✅ Done |
| TKT-003 | Ticket Availability Check | 🟡 In Progress |

---

## Current State (2026-11-30)

- Tickets are created with the order when checkout starts (`pending`), become `valid` when Stripe confirms payment, and `used` at door check-in (ORG-004). Statuses: `pending` / `valid` / `used` / `refunded` / `cancelled`.
- QR payload is `<ticketNumber>.<HMAC signature>`, signed with `TICKET_QR_SECRET` in `packages/api/src/lib/codes.ts` and stored in `tickets.qr_code`. PNGs are rendered on demand by `/api/tickets/qr`; web pages draw inline SVG. No Vercel Blob.
- Mis boletos: web `/tickets` (signed-in users, or guests via a one-time email link and a signed cookie) and the native Tickets tab (`GET /api/tickets`, sign-in only). `/tickets/[orderNumber]` is a full-screen swipeable QR viewer with wake lock.
- Availability: stock is reserved atomically when checkout starts; sold-out tiers and events are marked and can't be bought. Per-tier "N de M disponibles" on the event page isn't built.
- Gap: stale holds are only swept when the next checkout for the same event starts, so an event held out entirely by abandoned checkouts stays "Agotado" (see TKT-003).
- Free events / RSVP aren't built: free orders are refused at checkout and "GRATIS" events show "Registro próximamente".

---

## Ticket Lifecycle

```
Order confirmed (payment webhook fires)
  → Generate tickets (one per OrderItem)
  → Generate QR code (HMAC-signed qrToken + PNG image)
  → Store qrToken + qrImageUrl in Ticket record
  → Send confirmation email with QR (see NTF-001)
  → Ticket status: 'active'

Event day:
  → Organiser scans QR (see ORG-003 / ORG-004)
  → Ticket status: 'checkedIn' (single-use)

Event cancelled / refund issued:
  → Ticket status: 'cancelled'
```

---

## QR Code Mechanics

### Token Format

```
qrToken = HMAC-SHA256(ticketId + eventId + orderId, SECRET_KEY)
```

Tokens are unique per ticket and cannot be guessed or forged. Verified server-side on every scan.

As built (`packages/api/src/lib/codes.ts`): `qrCode = <ticketNumber>.<HMAC-SHA256(ticketNumber, TICKET_QR_SECRET), base64url, 22 chars>`, stored in `tickets.qr_code`.

### QR Image

- PNG rendered server-side with the `qrcode` npm package, on demand (not pre-rendered)
- Minimum 200×200 px, high contrast
- Not stored: `/api/tickets/qr?code=…` serves it, only for validly signed codes. No Vercel Blob, no `qrImageUrl` column
- Displayed on My Tickets page and embedded in confirmation email
- Web pages draw the same code as inline SVG

### QR Scan Result States

| Result | Display | Action |
|--------|---------|--------|
| Valid, not checked in | Green screen + attendee name + ticket tier | Mark ticket as `checkedIn` |
| Already checked in | Red screen + "Already checked in at [time]" | No action |
| Invalid token | Red screen + "Invalid ticket" | No action |
| Wrong event | Red screen + "Wrong event" | No action |
| Cancelled ticket | Red screen + "Ticket cancelled" | No action |

---

## Dependencies

- `@boletify/api` — `packages/api/src/lib/tickets.ts` (`listOrdersForEmail`, `getPaidOrder`) and `packages/api/src/lib/codes.ts`; there's no `ticketRouter`
- `@boletify/api` — `packages/api/src/lib/checkin.ts` (ORG epic) validates QR payloads with `verifyTicketQr`
- `@boletify/db` — `tickets` table; `qr_code` column (no `qrImageUrl`)
- `apps/web/app/tickets/**` and `apps/native/app/(tabs)/tickets.tsx` — My Tickets and the QR viewer (`@boletify/screens` doesn't exist)
- `apps/web/app/api/tickets/route.ts` — orders for the native app (`@boletify/features` doesn't exist)
- `qrcode` npm package
- No Vercel Blob: QR PNGs are rendered on demand by `apps/web/app/api/tickets/qr/route.ts`
- `.env`: `TICKET_QR_SECRET` (HMAC key), `APP_URL` (QR image links in emails)

---

## Notes

- Each ticket in a multi-ticket order gets its own unique QR code.
- QR display on mobile should request `WakeLock API` to prevent screen sleep (Phase 3 § B-09) — graceful degradation on unsupported browsers.
- My Tickets page must show both upcoming and past tickets (past tickets are read-only, no QR display).
- Free events issue tickets immediately on RSVP confirmation (no payment step).
