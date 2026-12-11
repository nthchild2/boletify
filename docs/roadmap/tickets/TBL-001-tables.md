# TBL-001: Tables with Deposit and Minimum Spend

**Epic:** Nightlife
**Ticket ID:** TBL-001
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

A ticket tier can be a table (`ticket_tiers.kind = 'table'`). One ticket is one
table: the tier price is the deposit paid online, `seats` is how many people it
holds and `minimum_spend` is the venue's consumo mínimo, settled at the venue.
Quantity is the number of tables. The create form defaults a table tier to one
table per purchase, and checkout shows "Mesa para 6 · consumo mínimo $3,000".

## Acceptance Criteria

- [x] **AC1:** `kind`, `seats`, `minimum_spend` on ticket tiers; a table needs seats.
- [x] **AC2:** Create form: type, people per table, minimum spend; price reads "Anticipo".
- [x] **AC3:** Checkout shows the table detail under the tier name.
- [ ] **AC4:** Floor map to pick a specific table.
- [ ] **AC5:** Edit tiers of an existing event (the edit page has no tier editor yet).
