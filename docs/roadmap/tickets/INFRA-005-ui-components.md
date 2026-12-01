# TICKET: UI Component Library Expansion

**Epic:** Infrastructure
**Ticket ID:** INFRA-005
**Type:** feature
**Status:** ✅ Done

**Dependencies:** INFRA-004 (Design Tokens)

---

## Description

Expand `@boletify/ui` package with core components for the Brutal-Glass design system.

---

## Acceptance Criteria

- [x] **AC1:** `Card` component — brutal card with border, radius-md/lg, optional brick shadow
- [x] **AC2:** `GlassCard` component — glass surface with shadow-glass-*, backdrop-blur, catch-light effect
- [x] **AC3:** `Text` component family — Display, Heading, Body, Label, Caption, Overline, Mono — _Built as: one `Text` component with a `variant` prop (`display-*`, `heading-*`, `body-*`, `label`, `caption`, `overline`, `mono-*`)_
- [x] **AC4:** `Badge` component — small tag/chip, radius-xs, variant colors
- [x] **AC5:** `Avatar` component — radius-full, supports image or initials

---

## Implementation Status (2026-11-30)

- **Built in:** `a8b2da5` components (2026-04-18); `27ec885` Add native auth, stable theme, and UI tweaks; `a45e345` Fix remaining type errors and drop unused ui files
- **Code:** `packages/ui/src/components/` (`Card`, `GlassCard`, `Text`, `Badge`, `Avatar`, plus `Button`, `Input`), `packages/ui/src/shadows.ts`, `packages/ui/src/index.tsx`
- **Differs from plan:**
  - The package is `@repo/ui`. Each component has a native `X.tsx` and a web `X.web.tsx`.
  - Used across the native app. The web app mostly uses its own `apps/web/components/brutal-glass.tsx` and imports `@repo/ui` only on `/debug`.
- **Left to do:** Nothing.

---

## Implementation Summary

All components created in `packages/ui/src/components/` (`@repo/ui`):

| Component | File | Exports |
|-----------|------|---------|
| Card | Card/Card.tsx (+ Card.web.tsx) | Card, CardProps |
| GlassCard | GlassCard/GlassCard.tsx (+ .web.tsx) | GlassCard, GlassCardProps |
| Text | Text/Text.tsx (+ .web.tsx) | Text, TextProps, TextVariant |
| Badge | Badge/Badge.tsx (+ .web.tsx) | Badge, BadgeProps, BadgeVariant |
| Avatar | Avatar/Avatar.tsx (+ .web.tsx) | Avatar, AvatarProps, AvatarSize |

All exported from `packages/ui/src/index.tsx`.

---

## Related

- INFRA-004: Design Tokens & UI Package
- [06-design-principles-2026.md](../../06-design-principles-2026.md)