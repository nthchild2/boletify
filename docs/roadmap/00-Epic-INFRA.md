# Epic: Infrastructure (Foundation)

**Epic ID:** INFRA
**Status:** 🟡 In Progress

---

## Overview

Foundation layer for the Boletify platform. This epic establishes the core infrastructure components required before any feature development can begin: database, authentication, API layer, and shared design system.

This epic must be completed before feature epics (AUTH, EVENTS, PAYMENTS, etc.) can be developed.

---

## Tickets

| Ticket ID | Title | Status | Dependencies |
|-----------|-------|--------|--------------|
| INFRA-001 | Database Setup (Neon + Drizzle) | ✅ Done | - |
| INFRA-002 | Session Management & Auth Integration | ✅ Done | INFRA-001 |
| INFRA-003 | tRPC / API Layer | ✅ Done | INFRA-001, INFRA-002 |
| INFRA-004 | Design Tokens & UI Package | ✅ Done | - |
| INFRA-005 | UI Component Library Expansion | ✅ Done | INFRA-004 |
| INFRA-006 | Buyer App Shell & Navigation | 🟡 In Progress | INFRA-005 |
| INFRA-007 | Organiser App Shell & Navigation | 🟡 In Progress | INFRA-005 |
| INFRA-008 | Explore CSS Alternatives to Tailwind | ✅ Closed | INFRA-004 |
| NAV-001 | Navigation Strategy Decision | ✅ Done | - |

---

## Current State (2026-11-30)

- **Database:** Drizzle schema + Neon client in `packages/db` (11 tables, one generated migration). Env var is `BOLETIFY_DATABASE_URL`.
- **Auth:** Auth.js v5 (Credentials, JWT, 30 days) for web in `apps/web/lib/auth.ts` and `apps/web/middleware.ts`; HMAC-signed Bearer tokens for native from `apps/web/app/api/auth/`.
- **API:** tRPC in `packages/api` (`auth`, `events`, `orders`, `sales`, `organiser`, `promoCodes`), used by the web app, with business logic in `packages/api/src/lib/`. Native, the Stripe webhook, check-in, CSV export and ticket access use plain Next.js routes under `apps/web/app/api/`.
- **Design system:** semantic CSS variables + root `tailwind.config.js` (INFRA-008). Components in `@repo/ui` (`packages/ui`) are used mostly by native; web pages mostly use `apps/web/components/brutal-glass.tsx`.
- **Navigation:** Next.js App Router and Expo Router, kept separate (NAV-001); shared paths in `@boletify/routes`.
- **Left:** buyer deep links and web/native path parity (INFRA-006); an `/org/orders` page (the sidebar already links to it), Analytics nav, and an organiser-role check on `/org/*` (INFRA-007).

---

## Rationale

### Why These Foundation Components?

| Component | Why First | What It Enables |
|-----------|-----------|-----------------|
| **Database** | All data lives here | Events, tickets, orders, users |
| **Auth** | Security foundation | Protected routes, sessions |
| **API** | Client-server communication | Frontend to backend calls |
| **Design System** | UI consistency | Reusable components, tokens |
| **Navigation** | App structure | Route definitions |

---

## Technical Decisions

### Database
- **Provider:** Neon (serverless PostgreSQL)
- **ORM:** Drizzle ORM (smaller bundle than Prisma, SQL-like queries)
- **Rationale:** Tech doc ADR-003, ADR-004

### Auth
- **Provider:** Auth.js v5 (NextAuth)
- **Sessions:** JWT strategy (simpler than DB sessions; middleware uses `next-auth/jwt` decode for Edge Runtime compatibility)
- **Rationale:** Tech doc ADR-006. Changed from DB sessions to JWT to avoid Edge Runtime incompatibility with bcryptjs/neon imports in middleware.

### API
- **Pattern:** tRPC (end-to-end type safety)
- **Alternative:** Next.js API routes if tRPC adds complexity
- **Rationale:** Tech doc ADR-002

### Design System
- **Tokens:** semantic CSS variables (`apps/web/styles/global.css`, `apps/native/tailwind.css`) mapped in the root `tailwind.config.js`; JS palette in `packages/ui/src/theme.ts`. There is no `@boletify/tokens` package.
- **UI:** `@repo/ui` (`packages/ui`) — shared components (Button, Input, etc.)
- **Styling:** Tailwind CSS + NativeWind for cross-platform

---

## Package Structure (Current, 2026-11-30)

```
apps/
├── web/                 # Next.js 16 app (also hosts the API: tRPC + REST routes)
└── native/              # Expo app (Expo Router + NativeWind)
packages/
├── api/                 # @boletify/api — tRPC routers, business logic (src/lib), email templates, validators, password utils
├── db/                  # @boletify/db — Drizzle schema, Neon client, migrations
├── routes/              # @boletify/routes — shared paths, sale-status and event-time helpers
├── ui/                  # @repo/ui — shared components (native + .web.tsx) and theme palette
└── typescript-config/   # @repo/typescript-config
```

> **Note (2026-04-17):** `@boletify/auth` and `@boletify/shared` were consolidated into `@boletify/api` per Option A decision. This simplifies the package structure — validators, password helpers, and tRPC routers are now in one package.

---

## References

- Tech Doc: [04-technical-architecture.md](../04-technical-architecture.md)
- Design Doc: [06-design-principles-2026.md](../06-design-principles-2026.md)
- Product Doc: [02-product-design.md](../02-product-design.md)