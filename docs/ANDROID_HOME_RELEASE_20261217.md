# Android Home release — 2026-12-17

Status: prepared for publication; device verification pending.

## Scope

Android production, @kitailo0427/sarke2, channel production, runtime 1.2.2.
The native app config, EAS profiles, dependencies and lockfile match the already
verified Play binary 1.2.2 (7). No iOS update or Play submission is involved.

- New Home: company cards with actual counts and real street maps, seven actions,
  completed activity/report sections and cycling daily tips.
- Supplied icons, Noto Sans Georgian 400/600/700/800 and scoped light/dark colors.
- Whole-word action labels and 500 ms staggered icon entrance, with reduced-motion
  and screen-reader exceptions. Inspection/instruction standalone blocks removed.
- Seven supplied inspection photos; existing categories and templates preserved.
- Risk/PPE company selection shares guarded offline-capable draft creation.
- Android system photo picker wiring and permission handling fixes.
- Previously published OSM crash fix and card/hero street maps retained.
- Auth-maintenance guards retained but the expired deadline is not set.

## Isolation

Source copied from the working tree into branch release/android-home-20261217,
starting at 75712c2a. Three Syncthing conflict/temporary files are excluded and
remain untouched in the main working directory. No .env or private key copied.
Local node_modules junction is dependency-only; application source is isolated.

## Automated checks

- Lint passes: TypeScript, shared-primitive guard, generated-token freshness.
- 126 focused tests pass across 16 files: Home typography/activity/navigation,
  risk/PPE creation, inspection avatars/routing, photo-picker bus, auth pause
  expiry/layout and Android map configuration/bridge/static tiles.
- Android bundle and source-map inspection: pending export completion.

## Device checklist

HONOR MTN-NX1, Android 16, connected over authorized ADB.

- Update download and activation; Home fonts/icons/word wrapping/stagger.
- Seven Home destinations and back navigation.
- Inspection template images and existing category list.
- Company card, project detail and interactive map.
- Activity/history/reports, tip cycling and tab navigation.
- Light and dark appearance; restore the user's theme afterwards.
- Crash/JavaScript errors during foreground use and restart.

Read-only navigation is preferred. Do not submit inspection/signature documents,
send notifications, change real project records, log out or clear application data
to test this visual release. Unit tests cover draft-writing behavior; live record
creation, photo upload and final PDF submission are outside this smoke check.

## Publication / device results

Pending.
