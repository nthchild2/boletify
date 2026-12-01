# Epic: Events

**Epic ID:** EVT
**Status:** 🟡 In Progress

---

## Overview

Event creation, editing, publishing, and deletion for organizers. Covers the full event lifecycle from draft to published to ended/cancelled. Includes ticket tier configuration (GA, VIP, Early Bird), event metadata (description, cover image, venue, genre tags), and publishing workflow.

Phase 2 refs: O3 (event creation), O4 (ticket tier config), O5 (fee preview), O7 (publish + shareable link), S1 (early-bird pricing).

---

## Tickets

| Ticket ID | Title | Status |
|-----------|-------|--------|
| EVT-001 | Event Creation (with Ticket Tiers) | 🟡 In Progress |
| EVT-002 | Event Update / Edit | 🟡 In Progress |
| EVT-003 | Event Publish / Delete | 🟡 In Progress |
| EVT-004 | Featured Event Slider (Web Home) | 🟡 In Progress |

---

## Current State (2026-11-30)

- **Create / edit:** web wizard at `/org/events/create` (details, then tiers) and `/org/events/[id]/edit` via tRPC `events` (`packages/api/src/routers/events.ts`); native screens use REST `/api/org/events`. Times are entered on a Mexico City clock.
- **Publish / back to draft / delete:** rules in `packages/api/src/lib/event-lifecycle.ts`. Back to draft and delete are refused once an event has paid or in-progress orders. Cancelling with refunds and admin suspension aren't built.
- **Home slider:** `apps/web/components/featured-slider.tsx` shows the first 5 events from `/api/events`; no curation or `featuredRank`.
- **Not built:** image upload (covers are pasted URLs), rich-text description, end time, max-per-order field, free/RSVP events (checkout refuses MXN 0 orders), absorb-fee toggle and fee preview, tier edit/remove after creation, slug uniqueness (no unique index), share links after publish, Stripe Connect gate.
- Native create has no tier step, so events created on native can't be published yet.

---

## Event Lifecycle

```
DRAFT → PUBLISHED → ENDED
         ↘ CANCELLED (by organiser or admin)
```

- Events start as `DRAFT` — visible only to the organiser
- Publishing sets `status = 'published'` and populates `publishedAt`
- Only `published` events appear in the discovery feed and are accessible to buyers
- Soft delete sets `deletedAt` timestamp; events are excluded from queries but retained for financial records (SAT 5-year requirement)
- Event cancellation triggers refund flow for all orders (see NTF-003 for cancellation email)

---

## Shared Technical Foundation

### Slug Generation

Auto-generated from title + date + city: e.g., `noche-indie-rock-cdmx-2026-05-15`
Unique index on `Event.slug`. If duplicate, append `-2`, `-3`, etc.

### Ticket Tier Types (MVP)

| Type | Notes |
|------|-------|
| General Admission | Single price, unreserved. Default. |
| Free / RSVP | `price = 0`. No payment flow. Issues QR for check-in. |

Early-bird pricing and named tiers (VIP, Meet-and-greet) are v1.1 features.

### Image Upload

- Client-side crop (`react-cropper` or similar)
- Upload to Vercel Blob
- Max 5 MB, JPG/PNG/WebP
- Cover image URL stored in `Event.coverImageUrl`

---

## Dependencies

- `@boletify/api` — `eventsRouter` implements `create`, `createTicketTier`, `update`, `publish`, `unpublish`, `delete`, `lifecycleState`
- `@boletify/db` — `events`, `ticketTiers` tables exist
- `apps/web` / `apps/native` — organiser event screens live in the apps (there is no `@boletify/screens` package); the web create wizard is wired
- No `@boletify/features` package; web calls tRPC directly, native calls REST `/api/org/*`
- Vercel Blob: `BLOB_READ_WRITE_TOKEN` (not set up yet)

---

## Notes

- Event descriptions use Tiptap rich-text editor (headless, React-native). Store as HTML or JSON. Render server-side for SEO.
- Fee preview toggle ("absorb fee") in the create-event wizard shows the organiser exactly what the buyer will pay — critical for transparency UX.
- Cover image upload + crop is shared infrastructure needed by EVT-001. Implement as a reusable component in `@boletify/screens`.
- Slug uniqueness validation should happen server-side before publish.
