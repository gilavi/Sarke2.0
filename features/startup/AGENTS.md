# startup

## What this module does
Android-only, offline 2.6-second particle-to-Hubble launch overlay matching the
2026-12-17 reference. The underlying auth/router/fonts bootstrap concurrently.

## Public API
`StartupGate` is imported by the root layout. Metro selects `.android.tsx`;
the base component is a transparent pass-through for iOS/web.

## Internal files
- `StartupIntro`: 96 deterministic native-driven particles converge to the
  existing logo, which appears on a subtle dark badge, then fades to the app.
- `particleTargets`: normalized mask samples from the existing app icon.
- `useIntroAnimation`: finite native Animated timeline and independent timeout.

## Gotchas
- Never gate mounting the navigator or SessionProvider on this animation.
- Do not replay on navigation, sign-in/out or AppState resume; only root mount.
- Reduce-motion / screen-reader users see a brief static logo (250ms).
- Back dismisses the overlay; a 3500ms failsafe prevents an animation callback
  failure from trapping users. Effects clean up timers, callbacks and listeners.
- Existing auth/terms/deep-link destinations remain owned by AuthGate.
- This OTA adds an in-app intro after the installed native splash; it does not
  change Android's system launch screen, native configuration or runtime.

## Canonical helpers
`components/HubbleMark`, `lib/accessibility.useAccessibilitySettings`.
