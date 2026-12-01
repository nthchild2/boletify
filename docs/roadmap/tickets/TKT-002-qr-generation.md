# TKT-002: QR Code Generation (HMAC-signed)

**Epic:** Tickets
**Ticket ID:** TKT-002
**Type:** feature
**Status:** ✅ Done

---

## Description

Generate unique QR codes for each ticket at purchase confirmation. Each QR contains an HMAC-signed token that the organiser's check-in scanner validates server-side. The QR image is pre-rendered as a PNG and stored (or generated on-demand).

Phase 2 refs: B8 (order confirmation + QR ticket delivery), § 8.2 (QR mechanics), Phase 4 § 4.3 (QR token security).

---

## Acceptance Criteria

- [x] **AC1:** Each ticket gets a unique `qrToken`: `HMAC-SHA256(ticketId + eventId + orderId, QR_SECRET_KEY)`. — _Built as: `<ticketNumber>.<signature>` in `tickets.qr_code`, where the signature is HMAC-SHA256(ticketNumber, `TICKET_QR_SECRET`), base64url, first 22 chars_
- [x] **AC2:** QR codes are pre-rendered as PNG images (200×200px, high contrast) and stored in Vercel Blob. URL stored in `Ticket.qrImageUrl`. — _Built as: rendered on demand, not stored. `/api/tickets/qr?code=…` returns a 480px PNG (only for validly signed codes, cached as immutable); web pages draw inline SVG. No Vercel Blob, no `qrImageUrl` column_
- [x] **AC3:** QR codes are generated server-side immediately after payment confirmation (webhook fires). — _Built as: the signed code is created with the ticket when checkout starts (status `pending`); the webhook flips it to `valid` on payment_
- [x] **AC4:** The QR code is embedded in the order confirmation email (as an image attachment or CID reference). — _Built as: an `<img>` pointing at the `/api/tickets/qr` URL, not an attachment or CID_
- [x] **AC5:** The QR code is displayed on the full-screen ticket detail page in My Tickets.
- [x] **AC6:** QR tokens are single-use: first scan marks ticket as `checkedIn`; subsequent scans return "already checked in." — _Built as: door check-in (ORG-004) flips `valid` → `used` with one conditional UPDATE; later scans get `already_used` with the time_
- [x] **AC7:** Cancelled tickets have their QR codes invalidated (token still valid but ticket status checked in scanner). — _Built as: check-in rejects cancelled, refunded and unpaid tickets by ticket and order status_

---

## Implementation Status (2026-11-30)

- **Built in:** `c5e533c` Add Stripe card checkout with ticket holds and QR tickets; `a30aa10` Deliver tickets: confirmation email, Mis boletos and QR viewer; `a40dbc9` Add door check-in (scan side)
- **Code:** `packages/api/src/lib/codes.ts`, `apps/web/app/api/tickets/qr/route.ts`, `packages/api/src/lib/app-url.ts` (`ticketQrImageUrl`), `packages/api/src/lib/checkin.ts`
- **Differs from plan:**
  - Env var is `TICKET_QR_SECRET`, not `QR_SECRET_KEY`. Changing it breaks every QR already issued.
  - The signature covers only the random ticket number (`TKT-XXXXXXXXXX`); the scanner gets the event from the ticket row.
  - On-demand rendering instead of Vercel Blob: no `BLOB_READ_WRITE_TOKEN`, nothing to re-generate after a restore.
  - Ticket statuses are `pending` / `valid` / `used` / `refunded` / `cancelled` (not `active` / `checkedIn`).
- **Left to do:** Nothing.

---

## Figma Link

[Placeholder]

---

## Technical Notes

### Token Generation

```typescript
import crypto from 'crypto';

function generateQrToken(ticketId: string, eventId: string, orderId: string): string {
  const data = `${ticketId}:${eventId}:${orderId}`;
  return crypto
    .createHmac('sha256', process.env.QR_SECRET_KEY!)
    .update(data)
    .digest('hex');
}
```

### QR Image Generation

```typescript
import QRCode from 'qrcode';

async function generateQrImage(token: string): Promise<Buffer> {
  return QRCode.toBuffer(token, {
    type: 'png',
    width: 300,
    margin: 2,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}
```

### Token Validation (Check-in)

```typescript
// In checkinRouter.validate:
// 1. Look up ticket by qrToken from DB
// 2. Check ticket.eventId matches the event being checked into
// 3. Check ticket.status !== 'cancelled'
// 4. If status === 'checkedIn': return duplicate
// 5. Otherwise: set status = 'checkedIn', record checkIn log
```

### Storage

- QR PNG images: Vercel Blob at `qr-tickets/{ticketId}.png`
- Store the public URL in `Ticket.qrImageUrl`
- Fallback: generate on-demand if image is missing (e.g., after DB restore without blobs)

### Packages Touched
- [ ] `@boletify/api` — QR generation logic (called from webhook handlers)
- [ ] `@boletify/db` — `tickets.qrToken`, `tickets.qrImageUrl` columns
- [ ] `packages/email` — embed QR in order confirmation email
- [ ] Vercel Blob: `BLOB_READ_WRITE_TOKEN`
- [ ] Environment: `QR_SECRET_KEY`

---

## Dependencies

- PAY-001 / PAY-003 / PAY-004 (payment webhooks) — QR generation is triggered on payment confirmation

---

## Notes

- The QR token is the source of truth — the PNG image is a rendering of it. If the image is lost, re-generate from the stored token.
- QR tokens are stored in the DB (not just derived on-the-fly) to allow audit logging: we can see exactly what tokens were issued.
- The scanner should also verify `ticket.eventId === scannedEventId` — if someone tries to use a ticket at the wrong event, reject it.
- WakeLock API (Phase 3 § B-09): on the full-screen QR display page, request `navigator.wakeLock.requestSreen('screen')` to prevent the phone from dimming. Graceful degradation on unsupported browsers.
