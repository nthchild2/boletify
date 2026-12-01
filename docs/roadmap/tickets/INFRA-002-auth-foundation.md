# TICKET: Session Management & Auth Integration

**Epic:** Infrastructure
**Ticket ID:** INFRA-002
**Type:** feature
**Status:** ✅ Done

**Dependencies:** INFRA-001 (Database Setup)

---

## Description

Implement session management for web and mobile. This is the core of authentication — tracking "is logged in" state across requests.

> **Completed (2026-04-17):** Auth.js v5 + JWT sessions + tRPC context + middleware for web.

---

## Acceptance Criteria

- [x] **AC1:** Auth.js v5 configured in web app with credentials provider
- [x] **AC2:** Session created on login — JWT strategy (30 days)
- [x] **AC3:** tRPC context reads session → populates `userId` for protected procedures
- [x] **AC4:** Next.js middleware protects routes based on auth state
- [x] **AC5:** Logout invalidates session (handled by next-auth) — _Built as: Auth.js `/api/auth/signout` clears the cookie; JWTs aren't revoked server-side_

---

## Implementation Status (2026-11-30)

- **Built in:** `16eda8c` / `79c23a9` (2026-04-17); `786e454` Add organiser UI and API endpoints; `a30aa10` Deliver tickets (middleware stops guarding `/tickets`)
- **Code:** `apps/web/lib/auth.ts`, `apps/web/middleware.ts`, `apps/web/lib/trpc-context.ts`, `apps/web/lib/request-user.ts`, `apps/web/app/api/auth/[...nextauth]/route.ts`
- **Differs from plan:**
  - Sign-in page is `/auth/signin`, not `/login`. `/tickets` isn't guarded (guests get in with a magic link, AUTH-002); `/profile` is guarded but has no page.
  - Credentials `authorize()` uses raw `neon()` SQL, not Drizzle.
  - Native doesn't use Auth.js: it gets HMAC Bearer tokens from `/api/auth/login` (AUTH-003). Some REST routes accept either (`apps/web/lib/request-user.ts`); the tRPC context reads only the cookie.
  - `AUTH_SECRET` is required but missing from `.env.example`.
- **Left to do:** Nothing for this ticket. Note: the web UI has no sign-out button, and the header shows "Iniciar sesión" even when signed in.

---

## Implementation Summary

### Auth.js Setup (`apps/web/lib/auth.ts`)
- Credentials provider with bcrypt verification
- JWT session strategy
- Callbacks add `role` to token/session
- Custom pages: `/auth/signin`

### tRPC Integration
- Context factory pattern: apps provide session resolution
- Web: `apps/web/lib/trpc-context.ts` → Auth.js session → userId
- `protectedProcedure` enforces auth with TRPCError

### Protected Routes (`apps/web/middleware.ts`)
- Redirects unauthenticated → `/auth/signin?callbackUrl=`
- Redirects authenticated away from `/auth/signin`, `/auth/signup`
- Protects: `/org/*`, `/profile/*` (`/tickets` stopped being protected in `a30aa10`)

### API Routes
- `/api/auth/[...nextauth]` — Auth.js handlers
- `/api/trpc/[trpc]` — tRPC with session context

---

## Related

- Epic: [00-Epic-INFRA.md](../00-Epic-INFRA.md)
- Epic: [00-Epic-AUTH.md](../00-Epic-AUTH.md)