# TICKET: Database Setup (Neon + Drizzle)

**Epic:** Infrastructure
**Ticket ID:** INFRA-001
**Type:** feature
**Status:** ✅ Done

---

## Description

Set up the database foundation using Neon (serverless PostgreSQL) and Drizzle ORM. This is the foundation for all data storage in the Boletify platform.

---

## Acceptance Criteria

- [x] **AC1:** Drizzle schema created for core entities
- [x] **AC2:** `@boletify/db` package created with schema + Neon client
- [x] **AC3:** Database tables defined: users, events, ticket_tiers, orders, tickets, payments, sessions, accounts, organiser_profiles, promo_codes
- [x] **AC4:** TypeScript types generated (`$inferSelect`, `$inferInsert`)
- [x] **AC5:** Database migrations running — _Built as: one generated migration (`packages/db/src/migrations/0000_outstanding_wendell_rand.sql`, all 11 tables); schema is applied with `npx drizzle-kit push` from `packages/db`_
- [x] **AC6:** Database connection verified in apps — _Built as: `apps/web` and `@boletify/api` query Neon (Drizzle via `@boletify/db`, raw SQL via `apps/web/lib/sql.ts`); `apps/native` has no DB access and goes through the web API_

---

## Implementation Status (2026-11-30)

- **Built in:** `3a5fb19` Add infra roadmap and db package (Drizzle/Neon); `6bac7e3` Use BOLETIFY_DATABASE_URL env var
- **Code:** `packages/db/src/schema/index.ts`, `packages/db/src/client.ts`, `packages/db/src/migrations/`, `packages/db/drizzle.config.ts`, `apps/web/lib/sql.ts`
- **Differs from plan:**
  - Env var is `BOLETIFY_DATABASE_URL` (Neon's Vercel prefix). `packages/db/AGENTS.md` and `scripts/seed-events.mjs` still say `DATABASE_URL`.
  - `verification_tokens` (Auth.js table) now holds magic-link tokens for ticket access (AUTH-002); `sessions` is unused (web uses JWTs).
  - Many web pages and routes use raw `neon()` SQL instead of Drizzle; `apps/web/lib/sql.ts` reads `timestamp` columns as UTC.
  - Root `npm run db:generate|db:push|db:migrate|db:studio` call turbo tasks that don't exist in `turbo.json`; run `npx drizzle-kit …` inside `packages/db`.
- **Left to do:** Nothing.

---

## Related

- Tech Doc: [04-technical-architecture.md](../04-technical-architecture.md) § 4 (Database)
- Epic: [00-Epic-INFRA.md](../00-Epic-INFRA.md)
- Drizzle: https://drizzle.team