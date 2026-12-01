# TICKET: Buyer App Shell & Navigation

**Epic:** Infrastructure
**Ticket ID:** INFRA-006
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Set up the buyer app shell with navigation structure for both web and native. Establishes route definitions, tab navigation, and navigation guards for authenticated vs guest states.

---

## Acceptance Criteria

- [x] **AC1:** Route definitions for buyer flows (web: Next.js App Router, native: Expo Router) — _Built as: web `/`, `/events`, `/events/[id]`, `/checkout/[eventId]`, `/order/[orderNumber]`, `/tickets`, `/tickets/[orderNumber]`, `/tickets/acceso`, `/auth/signin`, `/auth/signup`; native `(tabs)/{index,search,tickets,account}`, `event/[id]`, `auth/{signin,signup}`; shared paths in `@boletify/routes`_
- [x] **AC2:** Tab navigation (Home, Search, My Tickets, Profile) — _Built as: native tab bar Inicio / Buscar / Mis boletos / Cuenta; web has a top nav, no tabs_
- [x] **AC3:** Navigation guards for auth state (logged in vs guest) — _Built as: web middleware guards `/org` and `/profile`; `/tickets` switches between account, magic-link guest and "request a link"; native screens check `useAuth()` inline (no route guard)_
- [ ] **AC4:** Deep linking support for shareable event links
- [ ] **AC5:** Web/native route parity — same paths, similar screens

---

## Implementation Status (2026-11-30)

- **Built in:** `10d0058` Native theming & event UI refactor; `27ec885` Add native auth, stable theme, and UI tweaks; `c5e533c` Add Stripe card checkout; `a30aa10` Deliver tickets: confirmation email, Mis boletos and QR viewer
- **Code:** `apps/web/app/`, `apps/web/middleware.ts`, `apps/native/app/_layout.tsx`, `apps/native/app/(tabs)/_layout.tsx`, `packages/routes/src/index.ts`
- **Differs from plan:**
  - Event detail is `/events/[id]` on web and `/event/[id]` on native (by id, not slug). Auth is `/auth/signin` / `/auth/signup`. The fourth tab is "Cuenta" (`account`); web has no `/profile` page.
  - Native has no checkout or ticket-detail screens: "Comprar boletos" opens the web checkout in the browser and the tickets tab shows QR codes in place. `apps/native/app/_layout.tsx` still declares a `checkout/[id]` screen with no file.
  - The web header always shows "Iniciar sesión / Registrarse", even when signed in.
- **Left to do:** Deep links (the Expo `scheme` is still the template's `com.turbo.example`; no universal links for event URLs). Same paths on web and native.

---

## Navigation Structure

### Buyer Web (Next.js)

```
/                           # Home / Discovery feed
/e/[slug]                   # Event detail
/checkout/[eventId]         # Checkout flow
/tickets                    # My tickets list
/tickets/[orderId]          # Ticket detail (QR)
/profile                    # User profile
/login                      # Login screen
/register                   # Register screen
```

### Buyer Native (Expo)

```
/(tabs)/                    # Tab: Home
/(tabs)/search              # Tab: Search
/(tabs)/tickets             # Tab: My Tickets
/(tabs)/profile             # Tab: Profile
/event/[slug]               # Stack: Event detail
/checkout/[eventId]         # Stack: Checkout
/tickets/[orderId]          # Stack: Ticket detail
/auth/login                 # Stack: Login
/auth/register              # Stack: Register
```

---

## Dependencies

- INFRA-005 (UI Components) for navigation chrome
- INFRA-004 (Design Tokens) for navigation styling
- AUTH-001 (Login/Register) for auth state detection

---

## Related

- NAV-001: Navigation Strategy Decision
- [06-design-principles-2026.md](../../06-design-principles-2026.md) §8 (Signature patterns)