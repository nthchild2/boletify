# EVT-003: Event Publish / Delete

**Epic:** Events
**Ticket ID:** EVT-003
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Implement event publishing (draft → published) and soft deletion. Publishing makes the event visible to buyers in the discovery feed and on its event page. Soft deletion hides the event from public queries while retaining records for financial compliance (SAT 5-year requirement).

Phase 2 refs: O7 (publish + shareable link), Phase 4 § 4.3 (soft delete).

---

## Acceptance Criteria

- [x] **AC1:** Organizer can publish a draft event. Publishing sets `status = 'published'` and `publishedAt = now()`.
- [x] **AC2:** Publishing validates required fields: title, date, venue, at least one ticket tier with quantity > 0. — _Built as: checks at least one tier with quantity > 0 and a future start date; title, venue and date are already required when the event is created_
- [ ] **AC3:** Publishing is blocked if the organiser has not completed payout setup (Stripe Connect not connected).
- [ ] **AC4:** After publish, the organiser sees a shareable URL and share buttons (WhatsApp, copy link).
- [ ] **AC5:** Organizer can cancel a published event. Cancellation sets `status = 'cancelled'` and triggers refund for all confirmed orders (see NTF for cancellation email).
- [x] **AC6:** Organizer can delete a draft event (not yet published). Sets `deletedAt = now()` (soft delete). — _Built as: also sets `status = 'deleted'`; the event drops out of every organiser and buyer query_
- [ ] **AC7:** Published events cannot be deleted — only cancelled. All financial records must be retained for SAT compliance.
- [ ] **AC8:** Admin can suspend any event: `status = 'cancelled'` + `deletedAt = now()`.

---

## Implementation Status (2026-11-30)

- **Built in:** `dde65fa` Finish event publish, back to draft and delete
- **Code:** `packages/api/src/lib/event-lifecycle.ts`, `packages/api/src/routers/events.ts` (`publish`, `unpublish`, `delete`, `lifecycleState`), `apps/web/app/api/org/events/[id]/{publish,unpublish}/route.ts` and `[id]/route.ts` DELETE (native), `apps/web/app/org/events/[id]/page.tsx`
- **Differs from plan:**
  - "Volver a borrador" (published → draft) was built instead of cancel. Unpublish and delete are both refused once the event has a paid order or a checkout holding tickets, so financial records stay. A published event with no orders can still be deleted (AC7 only half met).
  - The event page disables blocked buttons and shows the reason (`lifecycleState`). The router file is `events.ts`, not `event.ts`; UI is in `apps/web` and `apps/native` (no `@boletify/screens`/`features`). Native has publish and delete but no "back to draft".
- **Left to do:** Stripe Connect gate (AC3, no Connect yet); share URL + WhatsApp/copy buttons (AC4); cancel with refunds + email (AC5, post-MVP); admin suspension (AC8, no admin event tools).

---

## Figma Link

[Placeholder]

---

## Technical Notes

### API Changes
- `packages/api/src/routers/event.ts` — `publish` mutation
- `packages/api/src/routers/event.ts` — `delete` mutation (soft delete)
- `packages/api/src/routers/event.ts` — `cancel` mutation (cancellation + refund trigger)

### Publish Validation

```typescript
// In eventRouter.publish:
const event = await db.query.events.findFirst({ where: eq(events.id, input.eventId) });
if (event.status !== 'draft') throw new TRPCError({ code: 'BAD_REQUEST', message: 'Already published' });
if (!event.title || !event.date || !event.venueName) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Missing required fields' });
// Check at least one ticket tier exists and has quantity > 0
// Check Stripe Connect is set up for organiser
```

### Soft Delete

```typescript
// In eventRouter.delete:
await db.update(events)
  .set({ deletedAt: new Date() })
  .where(and(eq(events.id, input.eventId), eq(events.status, 'draft')));
// Returns error if event is published (must cancel instead)
```

### Event Cancellation + Refunds

```typescript
// In eventRouter.cancel:
// 1. Set event status = 'cancelled'
// 2. Find all confirmed orders for this event
// 3. For each order: initiate Stripe refund AND set order status = 'refunded'
// 4. Send cancellation email to all buyers
```

### Shareable URL Format

```
https://boletify.com/events/[slug]
```

### Packages Touched
- [ ] `@boletify/api` — `eventRouter.publish`, `eventRouter.delete`, `eventRouter.cancel`
- [ ] `@boletify/api` — `paymentRouter` — refund procedure for cancellation
- [ ] `@boletify/screens` — publish confirmation screen with share buttons
- [ ] `@boletify/features` — `usePublishEvent`, `useCancelEvent` hooks

---

## Dependencies

- EVT-001 (Event creation) — publish operates on created events
- ORG-001 (organiser payout setup) — publish blocked if Stripe Connect not connected
- NTF (Notifications) — cancellation email template (add to NTF epic)

---

## Notes

- Event cancellation refunds: Stripe refunds are synchronous; Mercado Pago refunds may be async. Handle MP refunds with a retry mechanism.
- Cancellation email should be sent only after all refunds are successfully processed (or at least initiated).
- The "delete" action for published events should not be exposed to the organiser UI — only admins see it, and it should be rare.
- Admin suspension is separate from organiser cancellation: admins can suspend any event for policy violations without triggering automatic refunds (manual review required).
