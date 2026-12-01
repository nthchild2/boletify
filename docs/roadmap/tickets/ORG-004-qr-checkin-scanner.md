# ORG-004: QR Door Check-In Scanner

**Epic:** Organiser Dashboard
**Ticket ID:** ORG-004
**Type:** feature
**Status:** 🟡 In Progress

---

## Description

Implement the browser-based QR check-in scanner for door staff: camera-based scanning, validation feedback, manual search fallback, and a real-time check-in counter. The scanner runs in the browser — no app install required.

Phase 2 refs: O10 (QR check-in scanner), Phase 4 § 1.1 (html5-qrcode), Phase 3 § O-11 (manual check-in fallback).

---

## Acceptance Criteria

- [x] **AC1:** Organiser opens the check-in page for their event. "Iniciar check-in" activates the camera scanner. — _Built as: "Abrir escáner" in the event's Check-in tab opens a full-screen page that starts the camera_
- [x] **AC2:** Pointing the camera at a QR code scans and validates it within 2 seconds. Result shown with full-screen color feedback: green (valid), red (invalid/duplicate/already used).
- [x] **AC3:** Valid scan: green screen + attendee name + ticket tier name + timestamp. Ticket marked as `checkedIn`. — _Built as: name, tier and "Boleto N de M", no time on the green screen; ticket goes to `status = 'used'` with `checkedInAt`/`checkedInBy`_
- [x] **AC4:** Duplicate scan: red screen + "Ya registró acceso a las [HH:MM]". Same attendee name shown. — _Built as: "Ya escaneado" + name + "Check-in: HH:MM · staff"_
- [x] **AC5:** Invalid token: red screen + "Boleto no válido." — _Built as: "Código no válido"_
- [x] **AC6:** Wrong event: red screen + "Este boleto es para otro evento." — _Built as: "Boleto de otro evento" (no attendee details shown)_
- [x] **AC7:** Real-time counter: "47 / 200 registrados" updated after every scan. — _Built as: "47/200 ✅" in the header, also refreshed every 10 s_
- [x] **AC8:** Manual search: staff can search by attendee name or email and check in manually. — _Built as: also by order or ticket number, in the Check-in tab and inside the scanner_
- [ ] **AC9:** Recent scan log: shows the last 25 scans with result, name, and time.
- [ ] **AC10:** Flashlight toggle button for low-light venues (Camera Torch API).

---

## Implementation Status (2026-11-30)

- **Built in:** `a40dbc9` Add door check-in: QR scanner, manual search and live counter
- **Code:** `packages/api/src/lib/checkin.ts`, `apps/web/app/api/org/events/[id]/check-in/{route,auth}.ts`, `.../check-in/search/route.ts`, `apps/web/app/org/events/[id]/check-in/{page,panel,shared}.tsx`
- **Differs from plan:**
  - No `checkinRouter`: REST routes (web session or Bearer token) call `lib/checkin.ts`. Admission is one conditional UPDATE, so two doors can't admit the same ticket.
  - Camera decoding uses the browser's `BarcodeDetector` with a `jsqr` fallback (iOS), not `html5-qrcode`. Also accepts pasted codes and USB/Bluetooth scanners; vibration and wake lock.
  - Extra red reasons: pago pendiente, reembolsado, cancelado.
  - Web only, in `apps/web` (`@boletify/screens`, `@boletify/features` and `apps/mobile` don't exist); no native screen.
- **Left to do:** last-25 scan log (AC9); flashlight toggle (AC10); optional scan sounds.

---

## Figma Link

[Placeholder]

---

## Technical Notes

### html5-qrcode Integration

```typescript
// apps/web/components/checkin/QRScanner.tsx
import { Html5Qrcode } from 'html5-qrcode';

const scanner = new Html5Qrcode('qr-reader');
await scanner.start(
  { facingMode: 'environment' }, // rear camera
  { fps: 10, qrbox: 250 },
  (decodedText) => {
    // decodedText = qrToken
    validateToken(decodedText);
  },
  () => {} // ignore errors during scanning
);
```

### Torch API (Flashlight)

```typescript
const track = scanner.getRunningTrackCameraCapabilities();
if (track.torchFeature().isSupported()) {
  await track.torchFeature().apply(true);
}
```

### Check-In Logic (Server)

There is no `checkinRouter` (and no `packages/api/src/routers/checkin.ts`). The check-in logic was written for this ticket in `packages/api/src/lib/checkin.ts` and is served by REST routes under `apps/web/app/api/org/events/[id]/check-in/`.

### Packages Touched
- [ ] `@boletify/api` — `checkinRouter.validate`, `checkinRouter.manual`, `checkinRouter.getStats`, `checkinRouter.getLog` (not built; logic is in `lib/checkin.ts`)
- [ ] `@boletify/screens` — `CheckinScreen` (shell exists; wire up scanner)
- [ ] `@boletify/features` — `useCheckin` hook
- [ ] `apps/web` — QR scanner component (`html5-qrcode`)
- [ ] `apps/mobile` — same scanner works in mobile browser; native camera integration as enhancement

---

## Dependencies

- TKT-002 (QR generation) — QR tokens must be valid for scanner to work
- `@boletify/api` — check-in logic in `packages/api/src/lib/checkin.ts` (built with this ticket)

---

## Notes

- The scanner is a browser-based PWA feature — it works on iOS Safari 15+ and Chrome Android 100+. No app install needed.
- For very low-light venues, the flashlight toggle is essential. Test the Torch API on actual devices — support varies.
- If camera access is denied, show clear instructions to enable camera permissions.
- Manual check-in is critical as a fallback. Staff should never be stuck because of a damaged QR or glare.
- Consider a "sound on scan" setting: play a beep sound on valid scan, different sound on invalid. Useful in loud venues.
- The check-in log (last 25 scans) helps staff resolve disputes: "You were scanned at 9:47 PM."
