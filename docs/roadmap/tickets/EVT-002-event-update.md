# EVT-002: Event Update / Edit

**Epic:** Events
**Ticket ID:** EVT-002
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Allow organizers to edit their published events: update description, venue details, genre tags, cover image, and ticket tier pricing/availability. Organizer ownership is enforced server-side — organizers can only edit events they created.

Phase 2 refs: S6 (event edit after publish), Phase 4 § 4.3 (organizer ownership).

---

## Acceptance Criteria

- [x] **AC1:** Organizer can edit all event fields (title, description, date, venue, cover image, genre tags) from the event management page. — _Built as: "Editar" page; cover image is a pasted URL, no end-date field_
- [ ] **AC2:** Organizer can add or remove ticket tiers (if no tickets have been sold yet).
- [ ] **AC3:** Organizer can adjust ticket prices and quantities, but sold quantities cannot be decreased below what's already sold.
- [x] **AC4:** Server-side ownership check: only the organiser who created the event can edit it (enforced via `organiserProcedure`). — _Built as: `protectedProcedure` plus an `organiserId` filter (there is no `organiserProcedure`); REST PATCH does the same_
- [x] **AC5:** Event slug cannot be changed after publishing (URL stability for SEO). — _Built as: the slug can't be edited at all, draft or published_
- [ ] **AC6:** If a material change is made (date, time, venue), the system logs the change and optionally notifies buyers via email.
- [ ] **AC7:** Editing a live (ongoing) event is restricted: title and description changes allowed; date/time/venue changes blocked.

---

## Implementation Status (2026-11-30)

- **Built in:** `786e454` Add organiser UI and API endpoints; `2eac600` Show and enter event times in Mexico City time
- **Code:** `packages/api/src/routers/events.ts` (`update`), `apps/web/app/org/events/[id]/edit/page.tsx`, `apps/web/app/api/org/events/[id]/route.ts` (PATCH, native), `apps/native/app/org/edit/[id].tsx`
- **Differs from plan:**
  - No tier editing anywhere: no update or delete for tiers in tRPC or REST, and no UI to add tiers after creation.
  - Any field can be changed at any time, including the date of an event with sold tickets, with no log or email.
- **Left to do:** add/remove tiers (AC2); edit tier price/quantity with the sold-count guard (AC3); change log + buyer email for date/venue changes (AC6); live-event edit limits (AC7).

---

## Figma Link

[Placeholder]

---

## Technical Notes

### API Changes ✅
- `packages/api/src/routers/events.ts` — `update` mutation implemented
- Ownership check enforced server-side

### Validation Rules

```typescript
// Cannot reduce quantity below sold count
const currentSold = await db.query.ticketTiers.findFirst({ where: eq(ticketTiers.id, tierId) });
if (input.quantity < currentSold.sold) {
  throw new TRPCError({
    code: 'BAD_REQUEST',
    message: 'Cannot reduce quantity below already-sold tickets'
  });
}

// Cannot edit date/time/venue for live events
if (event.status === 'live') {
  // block date, time, venue edits
}

// Slug is immutable after publish
```

### Buyer Notification (Material Changes)

If date/time/venue changes, send a notification email (new template: "event-changed"). This is a nice-to-have at MVP — not blocking.

### Packages Touched
- [x] `@boletify/api` — `eventRouter.update`
- [x] `apps/web` — edit screen at `/org/events/[id]/edit` (284 lines, pre-populates from tRPC query)
- [x] `apps/native` — edit screen at `apps/native/app/org/edit/[id].tsx` (271 lines)

---

## Dependencies

- EVT-001 (Event creation) — uses the same schema and API patterns

---

## Notes

- If the event has sold tickets, adding/removing tiers should be restricted to avoid confusion. Existing tiers can be edited but not deleted.
- Cover image re-upload should replace the existing image. The old blob should ideally be deleted (Vercel Blob has no automatic cleanup — consider this for future optimization).
- Consider adding an "edit history" log for audit purposes — not MVP scope.
