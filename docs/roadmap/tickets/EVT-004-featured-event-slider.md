# TICKET: Featured Event Slider (Web Home)

**Epic:** Events
**Ticket ID:** EVT-004
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Transform the single featured event on the web home screen into a horizontal slider that allows users to swipe through multiple featured events. This enables curators to showcase a carousel of curated/promoted events rather than a single static hero.

Phase 2 refs: S2 (home discovery feed), S3 (search + genre filters).

---

## Acceptance Criteria

- [x] **AC1:** Home screen displays a horizontally swipeable slider of featured events (minimum 2, max 10) — _Built as: the first 5 events from `/api/events` (latest start date first), no curation; works with 1 slide_
- [x] **AC2:** Slider supports touch swipe, mouse drag, and arrow key navigation
- [x] **AC3:** Active slide indicator shows current position (dots or fraction) — _Built as: dots plus a "01 / 05" counter_
- [x] **AC4:** Auto-advance to next slide after 5 seconds of inactivity (configurable) — _Built as: every 7 s by default (`autoAdvanceMs` prop), paused on hover, focus, drag and reduced motion_
- [x] **AC5:** Clicking a featured event navigates to the event detail page — _Built as: a "Ver detalles" button per slide, not the whole slide_
- [x] **AC6:** Slider is responsive and works on mobile viewports (single slide visible)
- [ ] **AC7:** Empty state shows a fallback promoted event if fewer than 2 featured events exist

---

## Implementation Status (2026-11-30)

- **Built in:** `10d0058` Native theming & event UI refactor (2026-05-23)
- **Code:** `apps/web/components/featured-slider.tsx`, `apps/web/app/page.tsx` (`FEATURED_COUNT = 5`)
- **Differs from plan:**
  - No `featuredRank` column and no `events.getFeatured` procedure. The home page fetches `/api/events` (published, cancelled and ended events, latest start date first) and takes the first 5: the events furthest in the future, cancelled ones included, and past ones when fewer than 5 are upcoming.
  - No `@boletify/screens` package; the slider lives in `apps/web`.
- **Left to do:** fallback promoted event when there are fewer than 2 (AC7; one event shows alone without controls, zero shows a "Próximamente" hero); admin curation / ranking.

---

## Figma Link

[Placeholder — link to Figma designs when available]

---

## Technical Notes

### API Changes
- [ ] tRPC procedure: `events.getFeatured` returns array instead of single event
- [ ] Add `featuredRank` field to Event for ordering in slider

### Database Changes
- [ ] Migration: Add `featuredRank` column to `events` table (nullable int, 1-based)

### Environment Variables
- [ ] None required

### External Services
- [ ] None

### Packages Touched
- [ ] `@boletify/api`
- [ ] `@boletify/db`
- [ ] `@boletify/screens` — WebHomeScreen
- [ ] `apps/web`

---

## Dependencies

| Ticket ID | Reason |
|-----------|--------|
| EVT-001 | Event Creation — events must exist before featuring |
| EVT-003 | Event Publish — only published events can be featured |

---

## Notes

- Featured events are curated by admins or scored algorithmically (ticket sales velocity, recency)
- Slider animation should be smooth (use CSS transforms, `will-change`)
- Consider reduced motion accessibility preference