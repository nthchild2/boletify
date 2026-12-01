# Epic: Notifications

**Epic ID:** NTF
**Status:** 🟡 In Progress

---

## Overview

Transactional email notifications covering the full buyer and organiser lifecycle: order confirmations, OXXO payment flows, event reminders, payout notifications, and cancellation alerts. All emails use Resend + React Email with branding from Phase 3.

Phase 2 refs: C1–C6 (all communications), § 8.2 (QR delivery), Phase 4 § 8.4 (email templates), Phase 3 Appendix B (all template specs).

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| NTF-001 | Order Confirmation Email | 🟡 In Progress |
| NTF-002 | OXXO Email Sequence (Reference + Confirmed + Expiry) | ⬜ Not Started |
| NTF-003 | Event Reminder Email (24h before) | ⬜ Not Started |
| NTF-004 | Organiser Payout Notification | ⬜ Not Started |

---

## Current State (2026-11-30)

- The order confirmation email (E-01) is live: React Email template `packages/api/src/emails/order-confirmation.tsx`, sent via Resend by `sendOrderConfirmation` (`packages/api/src/lib/tickets.ts`) when `markOrderPaid` flips an order to paid. Still missing: venue address, calendar link, cross-client testing.
- A second template, `packages/api/src/emails/ticket-access.tsx`, sends guests a one-time "ver mis boletos" link (AUTH-002); it isn't in the inventory below.
- `packages/api/src/lib/email/send.ts` never throws. Without `RESEND_API_KEY` it logs the email and, in dev, writes the HTML to `$TMPDIR/boletify-emails`; `/api/dev/email-preview?order=BOL-…` renders the confirmation.
- QR codes in emails are hosted PNGs from `/api/tickets/qr`, not attachments or CID.
- Nothing else exists yet: no OXXO emails (blocked on PAY-003), no crons (no `vercel.json`, no `/api/cron/*`), no payout emails (no Stripe Connect).

---

## Email Template Inventory

| Template | Trigger | Phase 3 Ref |
|----------|---------|-------------|
| Order confirmation | Card / Mercado Pago payment confirmed | E-01 |
| OXXO reference | OXXO PaymentIntent created | E-02 |
| OXXO confirmed | OXXO webhook fires | E-03 |
| OXXO expired | OXXO 72h cron job | E-04 |
| Event reminder | Cron: 24h before event | E-05 |
| Payout notification | Stripe Connect payout sent | E-06 |

---

## Technical Implementation

### Email Package

Templates live in `packages/api/src/emails/` (there's no `@boletify/email` package). Built so far: `layout.tsx`, `order-confirmation.tsx` (E-01) and `ticket-access.tsx` (guest magic link). Planned files from the original plan:

```
packages/email/src/
├── order-confirmation.tsx    # E-01
├── oxxo-reference.tsx        # E-02
├── oxxo-confirmed.tsx        # E-03
├── oxxo-expired.tsx          # E-04
├── event-reminder.tsx        # E-05
└── payout-notification.tsx   # E-06
```

Templates use React Email with inline styles; the brand colors live in `layout.tsx` (no Tailwind, no `@boletify/config`).

### Sending

- Resend API via `resend` npm package
- From: `EMAIL_FROM` (defaults to `Boletify <onboarding@resend.dev>`, which only delivers to the Resend account owner); reply-to `EMAIL_REPLY_TO`
- Subject lines in Spanish (es-MX)
- QR code images are hosted PNGs from `/api/tickets/qr` (not attachments or CID)
- Unsubscribe link in all non-transactional emails (marketing opt-in consent)

### Cron Jobs (Vercel Cron)

| Cron | Schedule | Purpose |
|------|----------|---------|
| Event reminder | Every 15 min | Check events starting in 24±15min; send E-05 |
| OXXO expiry | Every 15 min | Check OXXO payments past 72h; release inventory; send E-04 |

Cron routes: `/api/cron/event-reminders`, `/api/cron/oxxo-expiry` (not built; there's no `vercel.json` yet)

---

## Dependencies

- `packages/api/src/emails/` — email templates (order confirmation built; the rest not started)
- Resend: `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`; `APP_URL` for links and QR images
- Vercel Cron: `vercel.json` or `app/api/cron/*` routes (neither exists yet)
- `@boletify/api` — `markOrderPaid` (`packages/api/src/lib/checkout.ts`), called by the Stripe webhook, sends the confirmation email
- `@boletify/db` — `orders`, `tickets` tables for email data

---

## Notes

- All email copy must be reviewed for Spanish tone and brand voice (Phase 2 § 6.3).
- Event reminder should only fire if the buyer hasn't already checked in.
- OXXO expiry email should include a link to re-initiate purchase if the event isn't sold out.
- Payout notification email should show gross sales, fees deducted, and net payout amount (matching ORG-004 dashboard).
- Consider adding email open tracking (Resend supports it) for analytics (Phase 2 § 7.4).
