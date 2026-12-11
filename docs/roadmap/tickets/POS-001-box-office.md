# POS-001: Door Box Office and Cash-up

**Epic:** Point of sale
**Ticket ID:** POS-001
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Door staff (role "Puerta y taquilla", see ORG-005) sell tickets at the venue
from `/org/events/{id}/taquilla`. The money is taken at the door in cash or on
the venue's own card terminal, so a door order is created already paid, has no
Boletify service fee and is never paid out through Stripe Connect
(`payout_status = 'none'`). Inventory is the same as online: the door reserves
with the same conditional UPDATE, so it can't oversell what's left.

At the end of the night the same page shows the cash-up (corte de caja): the
total, cash vs. terminal, and one line per person who sold, with tickets by tier.

## Acceptance Criteria

- [x] **AC1:** `orders.channel` ('online' | 'box_office') and `orders.sold_by_user_id`.
- [x] **AC2:** Door, admin and owner can sell; tickets are admitted at once by default.
- [x] **AC3:** No service fee at the door; door orders are excluded from Connect payouts.
- [x] **AC4:** Cash-up per seller with cash, terminal and tickets per tier.
- [x] **AC5:** Unit tests for the sale rules and the cash-up summary.
- [ ] **AC6:** Void a door sale (admin or owner) with the tickets returned to stock.
- [ ] **AC7:** Box office in the native app.

## Notes

- Door sales show in Ventas with payment method "cash" or "terminal".
- A door buyer has no email unless one is given, so no ticket email is sent.
