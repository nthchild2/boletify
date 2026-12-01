# TICKET: Organiser App Shell & Navigation

**Epic:** Infrastructure
**Ticket ID:** INFRA-007
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Set up the organiser dashboard shell with navigation structure for web (organisers don't get a native app at MVP). Establishes sidebar navigation, protected routes, and organiser-specific screens.

---

## Acceptance Criteria

- [x] **AC1:** Route definitions for organiser flows — _Built as: `/org/dashboard`, `/org/events`, `/org/events/create`, `/org/events/[id]` (with Ventas and promo-code tabs), `/org/events/[id]/edit`, `/org/events/[id]/check-in`, `/org/settings`_
- [ ] **AC2:** Sidebar navigation (Dashboard, Events, Orders, Analytics, Settings)
- [ ] **AC3:** Protected routes — only organiser/role users can access
- [x] **AC4:** Dark mode (organiser uses bone.50 light theme per design doc) — _Built as: light/dark/system toggle in the sidebar; org pages use the shared semantic colour tokens_

---

## Implementation Status (2026-11-30)

- **Built in:** `786e454` Add organiser UI and API endpoints; pages added later in `d401686` (sales), `386b5ac` (settings), `d5a78c2` (promo codes), `a40dbc9` (check-in)
- **Code:** `apps/web/app/org/layout.tsx`, `apps/web/app/org/`, `apps/web/middleware.ts`, `packages/api/src/lib/organiser.ts`
- **Differs from plan:**
  - Create is `/org/events/create`, edit is `/org/events/[id]/edit`. Sales figures live on the Dashboard and the event's Ventas tab, not `/org/analytics`.
  - Native also has organiser screens (`apps/native/app/org/`), backed by REST routes under `apps/web/app/api/org/`.
- **Left to do:**
  - Sidebar: "Órdenes" links to `/org/orders`, which has no page; there's no Analytics item; `/org` itself has no page.
  - Role check: the middleware only checks sign-in, so a buyer can open `/org/*`. Data stays safe (organiser procedures need an organiser profile and return FORBIDDEN), but the pages show errors instead of redirecting.

---

## Navigation Structure

### Organiser Web (Next.js)

```
/org                        # Dashboard (redirect to /org/dashboard)
/org/dashboard              # Sales overview, key metrics
/org/events                 # Event list (draft, published, past)
/org/events/new             # Create event wizard
/org/events/[id]            # Event detail/edit
/org/orders                 # Orders list
/org/orders/[id]            # Order detail
/org/analytics              # Sales analytics, exports
/org/settings               # Organiser profile, payout settings
/org/settings/team          # Team members (v1.1)
```

---

## Design Notes

Per design doc §9 (Light mode):
- Page = `bone.50` (cream)
- Panel = white with 1px `ink.100` border
- Brick shadow = `ink.1000` (black)
- Primary CTA = `ink.950` fill + `signal.500` text + brick shadow

---

## Dependencies

- INFRA-005 (UI Components) for navigation chrome
- INFRA-004 (Design Tokens) for light mode styling
- ORG-001 (Organiser Profile) for profile setup

---

## Related

- NAV-001: Navigation Strategy Decision
- [06-design-principles-2026.md](../../06-design-principles-2026.md) §9 (Light mode)