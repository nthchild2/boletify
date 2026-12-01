# ORG-001: Organiser Profile Management

**Epic:** Organiser Dashboard
**Ticket ID:** ORG-001
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Allow organizers to manage their profile (business name, phone, bio, logo) and complete Stripe Connect onboarding for payout setup. The organiser dashboard is gated until payout setup is complete — events cannot be published without a connected Stripe account.

Phase 2 refs: O1 (organiser registration + profile), O2 (payout setup / KYC).

---

## Acceptance Criteria

- [ ] **AC1:** Organizer can view and edit their profile: business name, phone, bio (max 500 chars), logo upload.
- [ ] **AC2:** Organizer can initiate Stripe Connect onboarding from the profile page. Clicking "Configurar datos de pago" redirects to Stripe's hosted Connect onboarding flow.
- [ ] **AC3:** After completing Stripe onboarding, the organiser is redirected back and sees "Cuenta conectada" status.
- [ ] **AC4:** The organiser dashboard shows a prominent prompt to complete payout setup if not yet done. Events cannot be published without a connected account.
- [ ] **AC5:** Organizer's `stripeAccountId` is stored in `organiserProfiles` and `payoutReady` status is synced from Stripe Connect.
- [x] **AC6:** Profile updates are saved immediately and reflected across the platform. — _Built as: name and logo show as "Presenta …" on the public event page_

---

## Implementation Status (2026-11-30)

- **Built in:** `386b5ac` Add organiser profile settings and show the organiser on event pages; profile row created at signup in `72699e7` Add organiser signup, admin invite, and seed script
- **Code:** `packages/api/src/lib/organiser-profile.ts` (+ test), `packages/api/src/routers/organiser.ts` (`profile`, `updateProfile`), `apps/web/app/org/settings/page.tsx`
- **Differs from plan:**
  - Page is `/org/settings`, not `/org/profile`. Fields: organiser name (2–80), bio (≤500), logo as an https URL, and a public slug (unique). The `boletify.mx/o/<slug>` page it advertises doesn't exist yet.
  - No phone field (needs a new column). Web only, in `apps/web` (no `@boletify/screens`); no native screen.
  - No Stripe Connect code at all. The column is `stripeConnectId` (unused); there is no `payoutReady`. Checkout charges the platform account.
- **Left to do:** phone and logo upload (AC1); Connect onboarding, return handling and status sync (AC2, AC3, AC5); payout prompt and publish gate (AC4).

---

## Figma Link

[Placeholder]

---

## Technical Notes

### Stripe Connect Onboarding

```typescript
// In organiserRouter.setupConnect:
const account = await stripe.accounts.create({
  type: 'express',
  country: 'MX',
  capabilities: {
    card_payments: { requested: true },
    transfers: { requested: true },
  },
});

// Generate onboarding link
const link = await stripe.accountLinks.create({
  account: account.id,
  refresh_url: `${BASE_URL}/org/profile?connect=refresh`,
  return_url: `${BASE_URL}/org/profile?connect=complete`,
  type: 'account_onboarding',
});

return { url: link.url };
```

### Database Changes
- `organiserProfiles.stripeAccountId` — Stripe Connect account ID
- `organiserProfiles.payoutReady` — boolean, synced from Stripe

### Sync Stripe Connect Status

Stripe `account.updated` webhook event updates `payoutReady`. See PAY-002 webhook handler.

### Packages Touched
- [ ] `@boletify/api` — `organiserRouter.getProfile`, `organiserRouter.updateProfile`, `setupConnect`
- [ ] `@boletify/db` — `organiserProfiles` table
- [ ] `@boletify/screens` — profile screen, payout setup screen
- [ ] `apps/web` — Stripe Connect redirect handler (return URL)
- [ ] Stripe: `STRIPE_SECRET_KEY`

---

## Dependencies

- `@boletify/auth` — organiser role must exist (AUTH-001)

---

## Notes

- Stripe Connect Express onboarding is fully hosted by Stripe — minimal dev effort, just create the account and generate the link.
- For free events, Stripe Connect is still required (for identity verification and future paid-event capability), but payouts are "N/A — evento gratuito."
- The `payoutReady` status should be re-checked on every profile page load: if Stripe onboarding is incomplete, show a warning banner.
- RFC (tax ID) for factura generation is optional at MVP — collect it as a field but don't block on it.
