# TICKET: Design Tokens & UI Package

**Epic:** Infrastructure
**Ticket ID:** INFRA-004
**Type:** feature
**Status:** ✅ Done

---

## Description

Create the design system foundation with design tokens and shared UI components. This package enables consistent styling across both web and native platforms using Tailwind CSS (web) and NativeWind (native).

---

## Acceptance Criteria

- [x] **AC1:** Design tokens in Tailwind config (colors, spacing, typography, radii, shadows, motion, glow)
- [x] **AC2:** Tailwind configuration with all Brutal-Glass tokens
- [x] **AC5:** `@boletify/ui` package with core components — _Built as: the package is named `@repo/ui`_:
  - [x] Button
  - [x] Input / TextField
  - [x] Card
  - [x] GlassCard
  - [x] Text (typography components)
  - [x] Badge
  - [x] Avatar
- [x] **AC3:** `@boletify/tokens` package with JS exports for runtime access — _Built as: no tokens package; the colour palette (`themeColors`, `themeCSSVars`) and shadows (`brickShadows`, `glassShadows`) are exported from `@repo/ui` (`packages/ui/src/theme.ts`, `shadows.ts`). Spacing and type scales are Tailwind-only_
- [x] **AC4:** NativeWind configured for React Native
- [x] **AC6:** Components work on both web and native via react-native-web — _Built as: each component has a React Native file and a DOM `.web.tsx` twin, picked by the `.web.*` resolver in `apps/web/next.config.js`_
- [x] **AC7:** TypeScript types for all tokens and components — _Built as: every component exports its props type and colour tokens are typed by `ThemePalette`; Tailwind tokens have no TS types_

---

## Implementation Status (2026-11-30)

- **Built in:** `a8b2da5` components (2026-04-18); `10d0058` Native theming & event UI refactor; `27ec885` Add native auth, stable theme, and UI tweaks
- **Code:** `tailwind.config.js`, `apps/web/styles/global.css`, `apps/native/tailwind.css`, `apps/native/tailwind.config.js`, `apps/native/babel.config.js`, `apps/native/metro.config.js`, `packages/ui/src/`
- **Differs from plan:**
  - The UI package is `@repo/ui`, not `@boletify/ui`.
  - No `@boletify/tokens` package. Tokens are semantic CSS variables with light and dark values, mapped in the root `tailwind.config.js` (INFRA-008 decision). The hex palette in `packages/ui/src/theme.ts` is kept in sync with the two CSS files by hand.
  - Components are split per platform: `components/X/X.tsx` (React Native + NativeWind) and `X.web.tsx` (DOM). Web pages mostly use `apps/web/components/brutal-glass.tsx`; `@repo/ui` is used on web only on `/debug`.
- **Left to do:** Nothing.

---

## Implementation Summary (2026-04-17)

### Tailwind Tokens (Complete)
- Colors: ink, bone, signal, rosa, oxblood, leaf, sun, cenote
- Typography: display (Bricolage), body (Inter), mono (JetBrains Mono)
- Radii: 0, xs, sm, md, lg, xl, 2xl, 3xl, full
- Shadows: brick-sm/md/lg/signal/rosa, glass-sm/md/lg, glow-signal/rosa/focus
- Motion: keyframes (marquee), durations (80/120/220/420/720ms), easing curves
- Patterns: bg-mesh-gradient, bg-mesh-gradient-light
- Backdrop blur: glass-sm (20px), glass-md (32px), glass-lg (40px)

### UI Components (`@repo/ui`, files under `packages/ui/src/components/`)

| Component | File | Variants |
|-----------|------|----------|
| Button | Button/Button.tsx | primary, secondary, ghost; sm, md, lg |
| Input | Input/Input.tsx | label, error, placeholder |
| Card | Card/Card.tsx | default, bordered, ghost; none, brick-sm/md/lg |
| GlassCard | GlassCard/GlassCard.tsx | sm, md, lg intensity |
| Text | Text/Text.tsx | display-2xl→display-sm, heading-lg→heading-sm, body-lg→body-sm, label, caption, overline, mono-md, mono-sm |
| Badge | Badge/Badge.tsx | signal, rosa, oxblood, leaf, sun, cenote, ink |
| Avatar | Avatar/Avatar.tsx | xs, sm, md, lg, xl; src or initials |

Each also has a `.web.tsx` version for the web app.

---

## Related

- Epic: [00-Epic-INFRA.md](../00-Epic-INFRA.md)
- INFRA-005: UI Component Library Expansion (follow-up)
- Design Doc: [06-design-principles-2026.md](../../06-design-principles-2026.md)
- Tokens package for JS exports
- NativeWind setup verification

---

## Technical Notes

### Token Categories (per design doc 06-design-principles-2026.md)

| Category | Status | Location |
|----------|--------|----------|
| **Colors** | ✅ Done | tailwind.config.js |
| **Typography** | ✅ Done | tailwind.config.js |
| **Spacing** | ✅ Done | tailwind.config.js |
| **Radii** | ✅ Done | tailwind.config.js |
| **Shadows** | ✅ Done | tailwind.config.js |
| **Motion** | ✅ Done | tailwind.config.js |
| **Glow** | ✅ Done | tailwind.config.js |
| **Patterns** | ✅ Done | tailwind.config.js |

### Package Structure (2026-04-17 snapshot; see Implementation Status for today)

```
packages/ui/
├── src/
│   ├── index.ts      # Main exports
│   ├── button.tsx    # ✅ Done
│   ├── input.tsx     # ✅ Done
│   ├── card.tsx      # TODO
│   └── ...
└── package.json
```

### Next Steps

1. Add remaining UI components (Card, GlassCard, Text, Badge, Avatar)
2. Create `@boletify/tokens` package with JS exports (optional - tokens currently in Tailwind only)
3. Verify NativeWind cross-platform compatibility

---

## Related

- Epic: [00-Epic-INFRA.md](../00-Epic-INFRA.md)
- Design Doc: [06-design-principles-2026.md](../06-design-principles-2026.md)
- Tech Doc: [04-technical-architecture.md](../04-technical-architecture.md) § 6 (Design System)