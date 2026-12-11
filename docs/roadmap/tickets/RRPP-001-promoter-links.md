# RRPP-001: Promoter (RRPP) Links and Commission

**Epic:** Nightlife
**Ticket ID:** RRPP-001
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Admins and owners add promoters in Ajustes with a code and a commission
percent. A buyer who arrives with `?rp=CODE` on the venue page, the widget or
an event page keeps the code through checkout, and the paid order is credited
to that promoter (`orders.promoter_id`). An unknown or switched-off code never
blocks a sale. Ajustes shows each promoter's tickets, revenue (after promo
discounts) and commission. The organiser pays the commission directly;
Boletify doesn't collect or send it.

## Acceptance Criteria

- [x] **AC1:** `promoters` table, unique code per organiser, commission 0 to 50%.
- [x] **AC2:** `?rp=` carried from venue page, widget and event page to checkout.
- [x] **AC3:** Report per promoter: orders, tickets, revenue, commission, totals.
- [x] **AC4:** Switch a promoter's link off without losing their history.
- [ ] **AC5:** Remember the code in a cookie for buyers who leave and come back.
- [ ] **AC6:** Report by event and date range; CSV export.
- [ ] **AC7:** Pay commissions through Stripe Connect.
