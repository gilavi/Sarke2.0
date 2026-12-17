# components/auth

## What this module does

Auth-screen building blocks shared by `app/(auth)/login.tsx` (login + register
modes).

## Public API

- `AuthMaintenanceNotice()` — localized replacement for signed-out auth routes
  during the Android-only pause. No sign-in or registration controls. The auth
  layout uses `useAuthMaintenance`; existing signed-in sessions remain usable.

- `SocialAuthButtons({ mode, onError })` — the third-party sign-in block.
  - `mode: 'login' | 'register'` picks the Apple button type (SIGN_IN/SIGN_UP)
    and the Google label.
  - `onError(message | null)` surfaces failures to the host form's inline
    error slot; cancellations are swallowed internally.

## Internal files

- `SocialAuthButtons.tsx` — owns the platform fork and its busy state.

## Gotchas

- `EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL` is an absolute UTC deadline embedded
  at OTA publication. Empty/unset disables the pause; expiry restores the UI
  without another update. `lib/authMaintenance.ts` also guards password/Google
  sign-in, signup, OTP verification/resend, and auth deep links.
- This is a client maintenance gate, not a backend account ban. Older builds
  without the update and direct Supabase clients are unaffected.

- **iOS shows ONLY Sign in with Apple** (Apple guideline 4.8 — offering Google
  without Apple is a rejection; `googleIosClientId` in `app.json` is empty, so
  Google never worked on iOS anyway). Android keeps Google unchanged.
- The native Apple button needs the `expo-apple-authentication` native module:
  invisible in Expo Go / old builds — requires a dev client or TestFlight
  build, plus the Apple provider enabled in Supabase (Client ID `ge.sarke2.app`).
- `AppleAuthentication.isAvailableAsync()` gates rendering; when unavailable
  the component renders `null` and email/password auth remains.
- Apple HIG: button min-height 44pt (we use 48 to match `Button`).

## Canonical helpers it consumes

- `lib/session.tsx` — `signInWithApple()` (nonce + `signInWithIdToken` +
  first-auth name persistence) and `signInWithGoogle()`.
- `lib/errorMap.ts` — `friendlyError`, `isCancelledError`.
- `lib/theme` `useTheme().isDark` — Apple button style (BLACK on light theme,
  WHITE on dark).
