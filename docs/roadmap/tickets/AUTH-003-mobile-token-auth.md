# AUTH-003: Mobile Token Auth (Bearer)

**Epic:** Authentication
**Ticket ID:** AUTH-003
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Implement Bearer token authentication for the mobile app (Expo / React Native). Mobile cannot use HTTP-only cookies (native apps don't follow cookie semantics), so auth tokens are stored in Expo SecureStorage and sent as Authorization headers on every tRPC request.

Phase 4 refs: § 3.1 (mobile calls same tRPC API), § 7.3 (token-based sessions on mobile).

---

## Acceptance Criteria

- [ ] **AC1:** After login in the mobile app, a session token is received and stored in Expo SecureStorage (not AsyncStorage — SecureStorage is encrypted).
- [x] **AC2:** All tRPC requests from mobile include `Authorization: Bearer <token>` header. — _Built as: native doesn't use tRPC; every `apiFetch` call (`apps/native/lib/api.ts`) to the Next.js REST routes sends the Bearer header_
- [x] **AC3:** The tRPC context on the server reads the Bearer token from headers and resolves the session (same DB session lookup as web). — _Built as: REST routes check the token with `verifyToken()` (`apps/web/app/api/auth/token.ts`), a stateless HMAC check with no DB session; `apps/web/lib/request-user.ts` accepts Bearer or cookie. The tRPC context still reads only the cookie_
- [ ] **AC4:** On 401 response, the mobile app redirects to the login screen.
- [x] **AC5:** On logout, the token is removed from SecureStorage. — _Built as: removed from AsyncStorage_
- [ ] **AC6:** Token refresh is handled automatically when a new token is issued (e.g., after session extension).
- [ ] **AC7:** Guard `guards.requireAuth()` in `@boletify/navigation` works on mobile (imported by `apps/mobile/app/(organiser)/_layout.tsx` and buyer protected routes).

---

## Implementation Status (2026-11-30)

- **Built in:** `27ec885` Add native auth, stable theme, and UI tweaks; `89ed488` Extract auth token utilities to shared module; `c7b275a` Sign native auth tokens with HMAC-SHA256 and fail closed without AUTH_SECRET (merged in `86737b0`)
- **Code:** `apps/web/app/api/auth/token.ts` (+ `token.test.ts`), `apps/web/app/api/auth/login/route.ts`, `apps/web/app/api/auth/me/route.ts`, `apps/web/lib/request-user.ts`, `apps/web/app/api/org/auth-helper.ts`, `apps/native/lib/auth.tsx`, `apps/native/lib/api.ts`
- **Differs from plan:**
  - The token is `payload.HMAC-SHA256(AUTH_SECRET)`, valid 30 days, not a DB session, so it can't be revoked server-side.
  - Native calls REST routes (`/api/auth/*`, `/api/org/*`, `/api/tickets`), not tRPC. There is no `apps/mobile`, `@boletify/auth` or `@boletify/navigation`.
  - The token is stored in AsyncStorage (`boletify_auth_token`), which the Notes say not to do.
- **Left to do:** Move the token to `expo-secure-store` (not installed). On 401, send the user to sign-in (today a bad token is only dropped at app start; screens show an error). Token refresh (optional per Notes). Route guards: native screens check `useAuth()` themselves, and `apps/native/app/org/*` has none.

---

## Figma Link

[Placeholder]

---

## Technical Notes

### Token Storage

```
Expo SecureStorage
  Key: "boletify_session_token"
  Value: <session_token_string>
  Options: { accessible: EXPO_SECURE_STORE_OPTIONS.ACCESSIBLE.WHEN_UNLOCKED }
```

NOT `AsyncStorage` — that stores in plain text and is not encrypted.

### tRPC Client Setup (Mobile)

```typescript
// apps/mobile/lib/trpc/client.ts
const getAuthHeader = () => {
  const token = SecureStore.getItem('boletify_session_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const trpcClient = createTRPCReact<AppRouter>();
const httpBatchLink = new TRPCHTTPBatchLink({
  url: `${API_URL}/api/trpc`,
  headers: getAuthHeader,
});
```

### Server-Side Token Resolution

- `packages/api/src/trpc.ts` context builder reads `Authorization` header when `x-user-agent: mobile` is set (or always, since web uses cookies and mobile uses headers — they don't conflict).
- Session lookup uses the same DB sessions table as web.
- If token is invalid or expired → `TRPCError(UNAUTHORIZED)`.

### Token Lifecycle

| Event | Action |
|-------|--------|
| Login success | Server issues session token → stored in SecureStorage |
| API request | Token sent in `Authorization` header |
| Token expired | Server returns 401 → redirect to login |
| Logout | Token deleted from SecureStorage |
| App reinstall | Token lost → user must log in again (correct security behavior) |

### Packages Touched
- [ ] `@boletify/auth` — `validateToken()` helper (may be needed server-side)
- [ ] `@boletify/api` — `trpc.ts` context to read Bearer token from headers
- [ ] `apps/mobile` — tRPC client setup, SecureStorage integration, logout action
- [ ] `@boletify/navigation` — `guards` already exist; verify they work with mobile auth context

---

## Dependencies

- AUTH-001 (Login/Register) — token is issued on login
- `@boletify/api` — tRPC context must be updated to handle Bearer tokens

---

## Notes

- Do NOT store tokens in AsyncStorage — it is not encrypted and can be read by any app on the device.
- Expo SecureStorage uses the iOS Keychain and Android Keystore under the hood.
- Consider implementing token refresh if session expiry is short (e.g., < 24h). For MVP, sessions can be long-lived (30 days) — convenience trumps security overhead for a ticketing app.
- The `trpc.ts` context must gracefully handle both cookie auth (web) and Bearer auth (mobile) simultaneously — they are mutually exclusive and will never conflict.
