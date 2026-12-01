# AUTH-002: Magic Link Ticket Access

**Epic:** Authentication
**Ticket ID:** AUTH-002
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Allow buyers who purchased tickets as guests (without creating an account) to access their tickets via a magic link sent to their email. The magic link contains a one-time token that grants temporary read-only access to the buyer's tickets without requiring a password.

Phase 2 refs: B3 (guest checkout), B9 (My Tickets page), Phase 4 § 7.4 (guest checkout flow).

---

## Acceptance Criteria

- [x] **AC1:** After guest checkout, buyer receives an email with a magic link: `boletify.com/auth/magic-link?token=<one_time_token>` — _Built as: the order confirmation email links to that order's tickets with a signed key (`/tickets/<orderNumber>?k=…`); the one-time link (`/tickets/acceso?token=…`) is emailed when the buyer asks for it on `/tickets`_
- [x] **AC2:** Clicking the magic link validates the token server-side. If valid and unused, creates a temporary session scoped to the buyer's own tickets only. — _Built as: the link opens a confirm page that POSTs to `/api/tickets/access` (so mail scanners can't use up the token), which sets a signed HttpOnly cookie holding the email; no DB session_
- [x] **AC3:** The temporary session grants read-only access to the buyer's tickets (My Tickets page). No password set, no full account created.
- [x] **AC4:** The magic link token is single-use. After first click, it is invalidated.
- [x] **AC5:** If the buyer later creates an account with the same email, their existing guest orders are linked to the new account. — _Built as: orders aren't re-linked; a signed-in user sees every paid order whose buyer email matches their account email, once they've confirmed that email (`users.email_verified`)_
- [x] **AC6:** Magic link tokens expire after 7 days. — _Built as: links expire after 30 minutes (max 3 active per email); the guest cookie lasts 30 days_
- [ ] **AC7:** My Tickets page is accessible via magic link session on both web and mobile.

---

## Implementation Status (2026-11-30)

- **Built in:** `a30aa10` Deliver tickets: confirmation email, Mis boletos and QR viewer; "Require a verified email before matching tickets by email"
- **Code:** `packages/api/src/lib/tickets.ts`, `packages/api/src/lib/ticket-access.ts`, `packages/api/src/emails/ticket-access.tsx`, `packages/api/src/emails/verify-email.tsx`, `apps/web/app/api/auth/verify-email/`, `apps/web/app/auth/verificar/page.tsx`, `apps/web/lib/ticket-session.ts`, `apps/web/app/api/tickets/access/route.ts`, `apps/web/app/api/tickets/access/request/route.ts`, `apps/web/app/api/tickets/access/logout/route.ts`, `apps/web/app/tickets/acceso/page.tsx`, `apps/web/app/tickets/page.tsx`, `apps/web/app/tickets/access-request-form.tsx`
- **Differs from plan:**
  - No `magic_link_tokens` table: tokens are stored as SHA-256 hashes in `verification_tokens` (identifier `tickets:<email>`).
  - Plain Next.js API routes, not tRPC `sendMagicLink` / `validateMagicLink`. The landing page is `/tickets/acceso`, not `/auth/magic-link`.
  - The request form answers the same way whether or not the email has orders, so it can't reveal who bought tickets.
  - Accounts must confirm their email before orders are matched by it, on the web and in `GET /api/tickets` (native). Sign-up emails a one-time link (`verify-email:<userId>:<email>` in `verification_tokens`, 24 h), and unverified users can ask for another from Mis boletos on web or native. The link opens `/auth/verificar`, which confirms with a POST and sets `users.email_verified`. One rule decides access for both apps: `resolveTicketAccess` in `packages/api/src/lib/ticket-access.ts`. Existing accounts start unverified (no backfill).
- **Left to do:** Mobile: no magic-link deep link, and the native tickets tab needs sign-in. No "Crear cuenta" action for guests.

---

## Figma Link

[Placeholder]

---

## Technical Notes

### Token Format

```
magicLinkToken = randomUUID() — stored in a `magic_link_tokens` table
Token record: { token, email, expiresAt, usedAt (null until used) }
```

### API Changes
- tRPC procedure: `packages/api/src/routers/auth.ts` — `sendMagicLink`, `validateMagicLink`
- `orderRouter.getByEmail` (already stubbed) needs implementation

### Database Changes
- New table: `magic_link_tokens` with fields: `token (UUID, PK)`, `email`, `expiresAt`, `usedAt`, `createdAt`
- Guest `orders` are linked to `users` by email when account is created (on-login migration)

### Email Template
- Subject: "Accede a tus boletos — [Event Name]"
- Body: Greeting + "Haz clic aquí para ver tus boletos" button + magic link
- Sent via Resend (see NTF-001 for Resend setup)

### Packages Touched
- [x] `@boletify/api` — `authRouter`, `orderRouter.getByEmail` — _Built as: `packages/api/src/lib/tickets.ts` (no router changes)_
- [ ] `@boletify/db` — new `magic_link_tokens` table + migration
- [x] `apps/web` — magic link page at `(auth)/auth/magic-link/page.tsx` — _Built as: `apps/web/app/tickets/acceso/page.tsx`_
- [ ] `apps/mobile` — magic link deep link handler
- [ ] `@boletify/screens` — My Tickets screen (already exists, needs magic link session support)

---

## Dependencies

- AUTH-001 (Login/Register) must be complete first — magic link uses the same email infrastructure

---

## Notes

- Magic link session should be read-only: cannot access profile, cannot change password, cannot see other buyer data.
- The magic link page should also offer "Crear cuenta" as a secondary action — if the buyer creates an account with the same email, link future orders automatically.
- If magic link token is expired or already used, show a friendly error and offer to resend.
- Deep linking: on mobile, magic link should open the app and navigate directly to My Tickets.
