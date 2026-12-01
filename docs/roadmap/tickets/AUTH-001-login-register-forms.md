# AUTH-001: Login / Register Forms

**Epic:** Authentication
**Ticket ID:** AUTH-001
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Implement email/password login and registration forms for both web and mobile platforms. Web uses Auth.js with cookie sessions; mobile uses token-based auth.

> **Update (2026-04-17):** `@boletify/auth` and `@boletify/shared` consolidated into `@boletify/api`. Validators now at `packages/api/src/validators/auth.ts`.

---

## Acceptance Criteria

- [x] **AC1:** User can register with email + password (min 8 chars). API endpoint exists in `authRouter.register`. — _Built as: web and native sign-up forms call the REST route `/api/auth/register` (same rules); `authRouter.register` exists but isn't called_
- [x] **AC2:** User can log in with email + password. API endpoint exists in `authRouter.login`. — _Built as: web signs in through Auth.js Credentials, native through `/api/auth/login`; `authRouter.login` isn't called_
- [x] **AC3:** API returns appropriate error messages for: invalid email format, wrong password, non-existent account. — _Built as: login gives one message ("Email o contraseña incorrectos") for wrong password and unknown account; `/api/auth/register` doesn't check email format (only `authRouter` does)_
- [x] **AC4:** API validates: email already registered (CONFLICT), password too short.
- [x] **AC5:** Screen implementation — login/register UI in web and native apps with redirect handling
- [ ] **AC6:** Protected routes redirect unauthenticated users to login with `callbackUrl` preserved

---

## Implementation Status (2026-11-30)

- **Built in:** `27ec885` Add native auth, stable theme, and UI tweaks; `72699e7` Add organiser signup, admin invite, and seed script; `f96260d` Fix nested submit buttons on sign-in and sign-up pages
- **Code:** `apps/web/app/auth/signin/page.tsx`, `apps/web/app/auth/signup/page.tsx`, `apps/web/app/auth/signup/organiser/page.tsx`, `apps/web/app/api/auth/register/route.ts`, `apps/web/lib/auth.ts`, `apps/web/middleware.ts`, `apps/native/app/auth/signin.tsx`, `apps/native/app/auth/signup.tsx`, `apps/native/lib/auth.tsx`
- **Differs from plan:**
  - Forms use REST routes and Auth.js, not the tRPC `auth` router.
  - Extra: organiser sign-up at `/auth/signup/organiser` creates an organiser profile; admins are invite-only (`/api/admin/invite`).
  - Middleware guards `/org/*` and `/profile/*`; `/tickets` is open to magic-link guests (AUTH-002).
  - Native keeps its token in AsyncStorage, not SecureStore (AUTH-003).
- **Left to do:** The middleware adds `callbackUrl`, but `/auth/signin` ignores it and always goes to `/tickets` after login, organisers included. No sign-out button on web.

---

## Technical Notes

### Implementation Details (Updated 2026-05-27)

**Auth config:** `apps/web/lib/auth.ts` — NextAuth v5 with Credentials provider, JWT strategy. Uses raw `neon()` tagged-template queries (not Drizzle) to bypass `@neondatabase/serverless` v1.x incompatibility. Can revert to Drizzle once neon 0.10.4 is confirmed across all workspaces.

**Middleware:** `apps/web/middleware.ts` — Uses `next-auth/jwt` `decode()` instead of importing full auth config. This avoids pulling bcryptjs/neon into Edge Runtime. Reads `authjs.session-token` cookie directly.

**Environment:** Requires `AUTH_SECRET` and `AUTH_URL` in `.env.local`.

### Package References (Updated)

| Old Reference | New Location |
|--------------|--------------|
| `@boletify/shared` validators | `@boletify/api/src/validators/auth.ts` |
| `@boletify/auth` core | `@boletify/api/src/utils/password.ts`, `credentials.ts` |

### API Changes ✅
- tRPC procedure: `packages/api/src/routers/auth.ts` — `register`, `login` mutations implemented
- Input Zod schemas: `packages/api/src/validators/auth.ts` — email & password validation

### Database ✅
- `packages/db/src/schema/index.ts` — `users` table exists with all required fields

---

## Related

- [00-Epic-AUTH.md](../00-Epic-AUTH.md)
- INFRA-006: Buyer App Shell & Navigation
