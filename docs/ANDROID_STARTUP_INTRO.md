# Android animated launch — 2026-12-17

Reference: user-supplied WhatsApp video (3.7 seconds including the phone launcher
and final Home). The in-app intro lasts 2.6 seconds: warm orange particles gather
into the canonical Hubble mark on near-black, hold, then fade into the app.

- Android only, selected by `StartupGate.android.tsx` from the root layout.
- All artwork/code is bundled. No video player, network request, new dependency,
  native configuration, runtime or iOS change.
- Auth and fonts load concurrently beneath an inaccessible, touch-blocking
  overlay. Login/registration, existing sessions, terms and deep links keep their
  existing routing. The intro never signs out a user or changes stored data.
- Plays once per root mount (cold app start), not when switching tabs, resuming
  from background or signing in/out. A development full reload can replay it.
- Reduced motion / screen readers: static logo for 250ms. Back skips the intro.
  Independent 3500ms fallback and effect cleanup prevent an animation callback
  failure from trapping the app behind the overlay.
- Android's already-installed system/native splash still appears before JS
  starts. This OTA does not replace or animate that system-owned launch screen.

## Validation

- Full TypeScript, canonical-primitives and generated-token checks passed.
- Seven lifecycle tests passed: completion once, missing-callback fallback,
  reduced motion, back-to-skip, cleanup/late callbacks, preserving child state
  and no replay after navigation, and iOS/web pass-through.
- Browser rendering of the actual intro with native adapters confirmed the
  particle field, logo assembly and transition completion, without page errors.
  This is a visual preview, not a substitute for Android device verification.
- USB phone was not connected during this change; user requested to check the
  published animation themselves.

## Production release

- Published 2026-12-17 18:00:33 UTC (22:00 Tbilisi), Android production, runtime 1.2.2.
- Source commit: `c20dbbba`.
- Group: `3961f70a-bd82-43db-9b72-ccaa26dfa7b8`.
- Update: `01a28529-b91f-7597-9450-fa65c11f0368`.
- Bundle: `entry-c4a2cd06e9fd2e4e62528a53070f8b66.hbc` (7,830,948 bytes).
- Expo production manifest returned HTTP 200 and this exact update ID.
- Export audit confirmed Android startup resolution, native animation safeguards,
  all seven Home images, nine inspection images and four Georgian fonts. No
  native Google Map module, sync-conflict files, expired auth pause or native
  configuration drift. Existing company map/text refinements are preserved.
- EAS reported Published and returned the update record; PowerShell's process
  result was nonzero, so publication was independently verified against the
  production update endpoint rather than inferred from CLI exit status.
- Device receipt/visual confirmation remains with the user (USB disconnected).
