# Epic: Authentication

**Epic ID:** AUTH
**Status:** 🟡 In Progress

---

## Overview

Foundation authentication layer covering login, registration, and session management for both web and mobile platforms. Web uses cookie-based sessions via Auth.js; mobile uses Bearer tokens issued by Next.js routes in `apps/web/app/api/auth/` (kept in AsyncStorage for now; SecureStore is planned). This epic must be completed before any protected features can be wired up.

> **Update (2026-04-17):** `@boletify/auth` and `@boletify/shared` were consolidated into `@boletify/api` per Option A decision. Validators, password helpers, and tRPC routers are now in one package.

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| AUTH-001 | Login / Register Forms | 🟡 In Progress |
| AUTH-002 | Magic Link Ticket Access | 🟡 In Progress |
| AUTH-003 | Mobile Token Auth (Bearer) | 🟡 In Progress |
| AUTH-004 | Google OAuth | ⬜ Not Started |

---

## Current State (2026-11-30)

- **Web:** email/password sign-in and sign-up (buyer and organiser) with Auth.js v5 Credentials + JWT (`apps/web/lib/auth.ts`, `apps/web/app/auth/`); `/org` and `/profile` guarded by `apps/web/middleware.ts`.
- **Native:** sign-in/sign-up screens (`apps/native/app/auth/`) using HMAC-signed Bearer tokens from `/api/auth/login` (`apps/web/app/api/auth/token.ts`), stored in AsyncStorage.
- **Guest tickets:** one-time magic links on web (`packages/api/src/lib/tickets.ts`, `apps/web/app/tickets/`), stored hashed in `verification_tokens`.
- **Google OAuth:** not started.
- **Left:** honour `callbackUrl` after sign-in and add a web sign-out button (AUTH-001); magic links on mobile (AUTH-002); SecureStore, 401 handling and guards on native (AUTH-003); Google OAuth (AUTH-004).
- **Risk (fixed):** "Mis boletos" matches orders by email, and sign-up didn't verify it, so registering with someone else's address showed their tickets. Accounts now have to confirm their email with a one-time link (`users.email_verified`) before orders are matched by it, on the web and in `GET /api/tickets` (native). Existing accounts start unverified.

---

## Shared Technical Foundation

All auth tickets now consume `@boletify/api` which provides:
- Validators (Zod schemas): `registerSchema`, `loginSchema`, `changePasswordSchema`
- Password utilities: `hashPassword()`, `verifyPassword()` (bcrypt, cost 12)
- tRPC procedures: `publicProcedure`, `protectedProcedure`
- Auth router: `auth.register`, `auth.login`, `auth.getCurrentUser` (exists, but the apps use Auth.js and the REST routes in `apps/web/app/api/auth/` instead)

### Web Auth Flow (Updated 2026-05-27)

- Auth.js v5 with Credentials provider (raw neon SQL queries — bypasses Drizzle/neon version mismatch)
- JWT strategy (not DB sessions — avoids Edge Runtime incompatibility with bcryptjs in middleware)
- Cookie: `authjs.session-token` (dev) / `__Secure-authjs.session-token` (prod)
- Middleware in `apps/web/middleware.ts` uses `next-auth/jwt` `decode()` for Edge-compatible session verification
- Protected routes: `/org/*`, `/profile/*` (`/tickets` is open so magic-link guests can reach it)
- Auth routes redirect logged-in users: organisers → `/org/dashboard`, buyers → `/`

### Mobile Auth Flow

- Bearer token stored in AsyncStorage (plan: Expo SecureStorage, see AUTH-003)
- Token is stateless (HMAC-SHA256 with `AUTH_SECRET`, 30 days), checked by `verifyToken()`; no DB sessions
- No refresh; a bad token is dropped when the app starts

---

## Dependencies

- `@boletify/api` — auth core (validators, password utils, tRPC router, magic-link logic)
- `@boletify/db` — `users` table; `verification_tokens` holds magic-link tokens (the `sessions` table is unused)
- `@boletify/routes` — shared paths. There is no `@boletify/navigation`; native screens check `useAuth()` themselves

---

## Notes

- Guest checkout (AUTH-001) does NOT require an account — handled in checkout flow, not auth.
- Magic link ticket access (AUTH-002) is for non-logged-in buyers accessing tickets via email link — separate from password reset flows.
- Google OAuth is optional at MVP launch if manual email/password is fully functional; it's a strong nice-to-have for buyer conversion.
