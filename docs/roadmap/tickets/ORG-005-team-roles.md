# ORG-005: Organiser Team and Roles

**Epic:** Organiser
**Ticket ID:** ORG-005
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

The owner of an organiser account adds people who already have a Boletify
account from Ajustes → Equipo, as **Administrador** (events, sales, promo
codes, settings; no payouts or team) or **Puerta y taquilla** (check-in and
box office only). Roles live in `organiser_members`; every organiser lookup
goes through `getOrganiserAccess` / `getOrganiserId(userId, action)`.

## Acceptance Criteria

- [x] **AC1:** Only the owner adds, changes or removes members and sees payouts.
- [x] **AC2:** Admins reach every organiser screen and API except payouts and the team.
- [x] **AC3:** Door staff reach check-in only (and the box office, POS-001).
- [ ] **AC4:** Invite people who don't have an account yet (email invite).
- [ ] **AC5:** One person on several organisers' teams (needs an organiser switcher).
