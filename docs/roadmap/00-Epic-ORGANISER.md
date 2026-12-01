# Epic: Organiser Dashboard

**Epic ID:** ORG
**Status:** 🟡 In Progress

---

## Overview

Organiser-facing functionality: profile management, sales dashboard with real-time stats, buyer data export, and door check-in scanner. This is the organiser's primary interface for managing their events and understanding their audience.

Phase 2 refs: O1 (profile), O2 (payout setup / KYC), O8 (sales dashboard), O9 (buyer export), O10 (QR check-in scanner), O11 (payout summary).

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| ORG-001 | Organiser Profile Management | 🟡 In Progress |
| ORG-002 | Sales Dashboard Data | 🟡 In Progress |
| ORG-003 | Buyer Export (CSV) | 🟡 In Progress |
| ORG-004 | QR Door Check-In Scanner | 🟡 In Progress |

---

## Current State (2026-11-30)

- **Profile:** `/org/settings` edits name, bio, logo URL and public slug (tRPC `organiser`); the organiser shows on event pages. No phone, no logo upload.
- **Dashboard:** `/org/dashboard` and the event "Ventas" tab (tRPC `sales`, `packages/api/src/lib/sales.ts`) show sold/capacity, gross, net, daily sales, tiers, payment methods, check-ins and a buyer list, polling every 30 s. Web only.
- **Export:** `GET /api/org/export/buyers[?eventId=]` downloads a CSV per event or for all events. Not streamed.
- **Check-in:** full-screen scanner at `/org/events/[id]/check-in` (BarcodeDetector + jsQR), manual search and a live counter, via REST `/api/org/events/[id]/check-in` and `packages/api/src/lib/checkin.ts`. No scan log or flashlight.
- **Not built:** Stripe Connect payouts (no onboarding, `payoutReady` or payout history), fee/payout breakdown, native organiser dashboard.
- The sidebar links to `/org/orders`, which has no page yet.

---

## Organiser Capabilities

### Profile (`/org/profile`)

- Edit business name, phone, bio, logo
- Connect payout method (Stripe Connect onboarding)
- View payout history and pending payouts

### Dashboard (`/org/dashboard`)

- List of all events (upcoming, live, past) with status
- Per-event stats: tickets sold / total, revenue (gross + net), sales over time
- Real-time polling every 30s (MVP approach; SSE deferred)

### Event Detail (`/org/events/[eventId]`)

- Sales chart (tickets over time)
- Revenue breakdown by tier
- Payment method distribution (card / OXXO / Mercado Pago)
- Check-in count (updated live)
- Buyer list (name, email, tier, payment method, check-in status)

### Buyer Export

- CSV download: name, email, tier, purchase date, check-in status
- Available per-event or across all events

### Check-In (`/org/events/[eventId]/checkin`)

- Camera-based QR scanner (browser-based via `html5-qrcode`)
- Green ✅ / Red ❌ result with attendee name + tier
- Manual search fallback (name, email, ticket ID)
- Real-time check-in counter: "47 / 200 checked in"
- Recent scan log

---

## Stripe Connect (Payout Setup)

- Account type: Express (Stripe-hosted onboarding)
- Onboarding: click "Configurar datos de pago" → Stripe Connect → return to dashboard
- Payout speed: T+7 business days (Stripe Mexico default)
- Display "Pago estimado en 7 días hábiles" in dashboard

---

## Dependencies

- `@boletify/api` — `organiserRouter` has `profile` and `updateProfile`; sales and buyers are in the `sales` router (`overview`, `event`, `buyers`); `getPayouts` isn't built
- `@boletify/api` — there is no `checkinRouter`; check-in logic is in `packages/api/src/lib/checkin.ts`, served by REST routes
- `@boletify/db` — `organiserProfiles`, `events`, `orders`, `tickets` tables (no `checkIns` table; check-in is stored on `tickets`)
- `apps/web` — organiser screens live in the app (there is no `@boletify/screens` package): dashboard, events, settings, check-in
- No `@boletify/features` package; web pages call tRPC directly
- `jsqr` (plus the browser's `BarcodeDetector`) for QR scanning, instead of `html5-qrcode`
- Stripe Connect: `STRIPE_SECRET_KEY`, `stripeConnectId` on organiser profiles (column exists, not used yet)

---

## Notes

- Polling every 30s is sufficient for MVP. If organisers demand faster updates, evaluate SSE or shorter cache TTL — but this is premature optimisation.
- Buyer export must respect privacy (LFPDPPP): only export data for events the organiser owns. Server-side enforcement via `organiserProcedure` ownership check.
- QR scanner must work on iOS Safari 15+ and Chrome Android 100+. Low-light venues may need flashlight toggle (camera torch API).
- Manual check-in fallback is required for damaged QR codes, glare, or no-internet scenarios.
