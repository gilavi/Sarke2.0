# Android Home release — 2026-12-17

Status: published to Android production and smoke-tested on the connected phone.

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
- Android export passed: entry-533118aadcf8a161c451165c3cdd21a1.hbc,
  7,810,356 bytes, 54 assets. Seven Home PNGs, seven inspection JPGs and four
  Noto TTFs are included. Source inspection confirms Android Home routing and
  the safe maps shim, with no native react-native-maps implementation, Syncthing
  conflict sources or expired auth-pause timestamp bundled.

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

- Published 2026-12-17 12:27:57 UTC from source commit
  `295c87375bc195a293f143796733981ea9218275`.
- Update group: `2bde2b9b-d44e-4fc4-9c69-46680e02f002`.
- Android update: `01a283f9-36a8-7698-b0b4-db7c23239dae`.
- Expo production manifest returned HTTP 200 and this update ID for Android
  runtime 1.2.2. Phone logged DownloadComplete and isUpdatePending before the
  second restart; the redesigned Home and new assets then appeared.
- HONOR MTN-NX1 / Android 16, approximately 16:30–16:36 local: all seven action
  entry screens opened and returned successfully. Report, briefing and incident
  forms opened for the sole project; risk/PPE/docs opened project selection.
  No Continue/save/submit operation that creates a record was used.
- Seven supplied inspection photos were visually checked in the template grid.
  Drafts remained empty. The existing account shows 12 available system templates;
  this release did not add/remove template definitions.
- Home labels keep whole words. This phone uses the responsive three-column
  layout; four columns remain for wider/default-scale layouts. Fonts, light/dark
  cards, company count and map backdrop rendered; light mode was restored.
- Home map modal and project-detail map opened with OSM tiles. Zoom and pan
  responded. Company list/detail, history and reports empty state, calendar,
  More tab and next-tip text transition were exercised.
- Foreground process 10212 remained alive throughout navigation. Its captured
  log had zero FATAL EXCEPTION, ANR or E ReactNativeJS entries. A final intentional
  cold restart started process 13214 and displayed the new Home again, with zero
  fatal/ReactNativeJS errors. This is a short device smoke check, not a guarantee
  against all future crashes or a full end-to-end business-flow test.
- Final record creation, signing, photo upload, PDF generation/submission and
  prolonged offline/background behavior were not tested against real user data.
  The 500 ms animation schedule is covered by source checks; exact on-device
  timing was not measured frame-by-frame.
- Evidence is stored locally under
  `C:\Users\Medisoni\AppData\Local\SarkeDiagnostics\20261217`: publication JSON,
  bundle verification JSON, light/dark Home and inspection/map screenshots,
  foreground-session and final-restart logs. These device artifacts are not
  committed because they may contain account/project information.

Rollback baseline if a production regression is reported: previous maps-only
group `732ef045-18d0-4a88-b912-f67daa2a4543`, runtime 1.2.2, Android only.
