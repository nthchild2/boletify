# ORG-006: Branded Venue Page and Widget

**Epic:** Organiser
**Ticket ID:** ORG-006
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Each organiser gets a public page at `/o/{slug}` with their logo, cover image
and brand color, listing upcoming published events. The same list is served at
`/embed/o/{slug}` for an iframe on the venue's own website; its links open
Boletify in a new tab to buy. Settings shows the link and the iframe code.

## Acceptance Criteria

- [x] **AC1:** Brand color (hex) and cover image (https URL) editable in Ajustes.
- [x] **AC2:** `/o/{slug}` lists upcoming published events with the lowest price.
- [x] **AC3:** `/embed/o/{slug}` works inside an iframe and links out to buy.
- [ ] **AC4:** Custom domain per venue (needs the site deployed; Vercel domains).
- [ ] **AC5:** Checkout inside the widget without leaving the venue's site.
