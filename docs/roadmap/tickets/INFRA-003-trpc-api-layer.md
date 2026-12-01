# TICKET: tRPC / API Layer

**Epic:** Infrastructure
**Ticket ID:** INFRA-003
**Type:** feature
**Status:** ✅ Done

**Dependencies:** INFRA-001 (Database Setup), INFRA-002 (Auth Foundation)

---

## Description

Set up the API layer using tRPC for end-to-end type safety between frontend and backend.

---

## Acceptance Criteria

- [x] **AC1:** `@boletify/api` package created with tRPC router structure
- [x] **AC2:** tRPC server configured with context and procedures
- [x] **AC3:** Auth context injected (userId in context, protectedProcedure)
- [x] **AC4:** Auth router created (register, login, getCurrentUser)
- [x] **AC5:** Events router created
- [x] **AC6:** Orders router created
- [x] **AC7:** Payments router created — _Built as: the `payments` router was removed in `c5e533c`; payment starts in `orders.createCheckout` (`packages/api/src/lib/checkout.ts`) and Stripe webhooks hit the Next.js route `apps/web/app/api/webhooks/stripe/route.ts`_
- [x] **AC8:** tRPC client configured in web app
- [x] **AC9:** tRPC client configured in native app (with Bearer token) — _Built as: native has no tRPC client; `apiFetch` in `apps/native/lib/api.ts` calls Next.js REST routes with the Bearer token_

---

## Implementation Status (2026-11-30)

- **Built in:** `79c23a9` updates (2026-04-17); `c5e533c` Add Stripe card checkout (orders router rewritten, payments router removed); `d401686`, `386b5ac`, `d5a78c2` (sales, organiser, promoCodes routers)
- **Code:** `packages/api/src/trpc.ts`, `packages/api/src/index.ts`, `packages/api/src/routers/`, `packages/api/src/lib/`, `apps/web/lib/trpc.ts`, `apps/web/lib/trpc-provider.tsx`, `apps/web/app/api/trpc/[trpc]/route.ts`
- **Differs from plan:**
  - Routers today: `auth`, `events`, `orders`, `sales`, `organiser`, `promoCodes`. No `payments` router.
  - Business logic lives in `packages/api/src/lib/`. Several features skip tRPC and use plain Next.js routes under `apps/web/app/api/` instead: native auth, `/api/org/*` for native organiser screens, check-in, CSV export, ticket access, Stripe webhook.
  - The tRPC context reads only the Auth.js cookie, so native can't call tRPC.
  - `auth.register` / `auth.login` / `auth.getCurrentUser` exist, but no client calls them.
- **Left to do:** Nothing. If native moves to tRPC, the context must accept Bearer tokens first.

---

## Implementation Summary (2026-04-17, routers updated 2026-11-30)

### Routers Created

| Router | Endpoints |
|--------|-----------|
| `authRouter` | register, login, getCurrentUser |
| `eventsRouter` | create, getById, list, listByOrganiser, update, lifecycleState, publish, unpublish, delete, createTicketTier |
| `ordersRouter` | createCheckout, previewPromo, cancelCheckout, listByOrganiser |
| `salesRouter` | overview, event, buyers |
| `organiserRouter` | profile, updateProfile |
| `promoCodesRouter` | list, create, update, delete |

### Package Structure

```
@boletify/api/
├── src/
│   ├── index.ts              # Main exports + appRouter
│   ├── trpc.ts               # tRPC setup with context
│   ├── routers/
│   │   ├── index.ts          # Exports all routers
│   │   ├── auth.ts           # ✅ auth, register, login, getCurrentUser
│   │   ├── events.ts         # ✅ CRUD + publish + ticket tiers
│   │   ├── orders.ts         # ✅ checkout (create/cancel, promo preview), listByOrganiser
│   │   ├── sales.ts          # ✅ organiser sales figures
│   │   ├── organiser.ts      # ✅ organiser profile
│   │   └── promo-codes.ts    # ✅ promo code management
│   ├── lib/                  # Business logic (checkout, tickets, check-in, sales, promo, email…)
│   ├── emails/               # React Email templates
│   ├── validators/
│   │   └── auth.ts           # Zod schemas
│   └── utils/
│       ├── password.ts       # bcrypt
│       └── credentials.ts    # validation
└── package.json
```

### Web Client (`apps/web/lib/`)

- `trpc.ts` — tRPC React client
- `trpc-provider.tsx` — React Query provider
- `trpc-context.ts` — Session context resolver
- `auth.ts` — Auth.js configuration
- `/api/trpc/[trpc]/route.ts` — tRPC API handler
- `/api/auth/[...nextauth]/route.ts` — Auth.js handler

---

## Related

- Epic: [00-Epic-INFRA.md](../00-Epic-INFRA.md)
- Epic: [00-Epic-EVENTS.md](../00-Epic-EVENTS.md)
- Epic: [00-Epic-PAYMENTS.md](../00-Epic-PAYMENTS.md)