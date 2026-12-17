# Temporary Android sign-in pause

## Published window — 2026-12-16

- Project: `@kitailo0427/sarke2`, channel/branch `production`, Android runtime `1.2.2`.
- Update group: `20d0afc5-fa15-4b33-bcd1-b41f3260c26a`.
- Android update: `01a27b6f-0c51-7d9f-b1b5-41bd53f8076a`.
- Deadline: `2026-12-16T20:35:24.025Z` = **17 December 2026, 00:35:24 Asia/Tbilisi**.
- [Expo update](https://expo.dev/accounts/kitailo0427/projects/sarke2/updates/20d0afc5-fa15-4b33-bcd1-b41f3260c26a).
- Verified the production OTA endpoint serves this update to Android runtime
  `1.2.2`. Other runtimes were not updated. No iOS update was published.
- Validation: 34 targeted tests, lint/typecheck/primitive and token guards,
  Android bundle export, embedded deadline check, and unchanged default/iOS
  resolved Expo config. Native config matches the existing Android `1.2.2 (7)`
  build; 296 native/config-plugin/asset sources matched its EAS fingerprint.

## Behavior

Only new sign-in and registration are paused. Existing sessions, stored data,
offline queues, and iOS/web remain unchanged. Signed-out auth routes show a
localized maintenance notice instead of forms or social sign-in buttons.
Password sign-in, Google OAuth (including its return callback), signup, signup
OTP verification/resend, and email verification/recovery deep links are guarded.

## Activate for one day

After validating the target Android runtime, set an absolute UTC deadline in the
publishing terminal and publish the Android-only update:

```powershell
$env:EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL = [DateTime]::UtcNow.AddHours(24).ToString('o')
npm run update:android -- --message "Pause Android sign-in and registration for 24 hours"
```

Metro inlines this value into the bundle. Verify the exported bundle contains
the intended deadline before publication. The timer is global, not 24 hours
after each user's download. Expiry restores auth within a second while the
screen is open and immediately on app resume, without another OTA.

## Restore early

Publish a fresh Android-only update with the deadline empty:

```powershell
$env:EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL = ''
npm run update:android -- --message "Restore Android sign-in and registration"
```

Ensure the EAS `production` environment does not independently set this variable;
otherwise remove that value too. Do not republish the paused bundle to restore
early, because its deadline is embedded. Later feature updates should leave this
variable empty unless a new pause is explicitly requested.

## Boundaries

This is an application maintenance gate, not server-side authorization. It takes
effect only after the client downloads and launches the OTA; older apps and
direct Supabase clients can still authenticate. The shared Supabase backend is
not modified. Expiry uses the device clock. Never claim this blocks every client
immediately or revokes existing sessions.

## Implementation and validation

- `lib/authMaintenance.ts`: one deadline and the request guard.
- `hooks/useAuthMaintenance.ts`: expiry/resume refresh and listener cleanup.
- `app/(auth)/_layout.tsx`: replaces signed-out auth routes.
- `components/auth/AuthMaintenanceNotice.tsx`: Georgian/English notice.
- `lib/session.tsx` and `app/_layout.tsx`: request and deep-link guards.
- `tests/unit/authMaintenance.test.ts`: Android-only behavior, expiry, late OTA,
  request guard, live UI restoration, resume and cleanup.
