# Android production map crash


## Android map crash hotfix ? 2026-12-17

Play Store Android 1.2.2 (7) crashes when native Google Maps mounts: its manifest
lacks com.google.android.geo.API_KEY (confirmed via ADB crash/exit logs). Metro
now resolves all Android react-native-maps imports to
shims/react-native-maps.android.tsx. Cards use a neutral backdrop; interactive
maps offer an external Google Maps link and project selection by coordinates.
Address entry/geocoding and saved data remain available. MapPicker no longer
suggests tapping the unavailable embedded map. iOS/web resolution is unchanged.
This is an OTA mitigation, not a native-key repair: keep the fallback until a
new Android binary with a restricted Maps SDK key is built and verified.
Do not remove the fallback for runtime 1.2.2. Release status and device checks:
see docs/ANDROID_MAP_CRASH.md.

Release preparation: isolated checkout at published update commit
75712c2a2022836348e6e1c7322c0392783a280f, carrying the existing auth-maintenance
guards and Android release config. The expired auth pause is unset; EAS
production environment has no variables. New Home, fonts, and inspection
artwork changes are excluded. Target: @kitailo0427/sarke2, production, Android
runtime 1.2.2 only. No data reset or reinstall is required.

Status: published to Android production at 2026-12-17T11:29:13.369Z.

- Update group: `415af917-5502-4646-8771-39240bb75b00`.
- Android update: `01a283c3-7099-77c5-806d-323540ce0a5c`.
- Release source commit: `f32a7bcd`.
- Bundle: `entry-754c0efc583701ecf6538f178ef5a43f.hbc` (7,605,632 bytes).
- Validation: 18 targeted tests; main and isolated-release lint passed.
- Bundle source map confirms zero native react-native-maps modules, one safe
  Android fallback, no new Home/artwork, and no embedded expired pause deadline.
- Native config, dependencies and lockfile match the previously validated
  1.2.2 (7) configuration. No native plugin/key changes were included.
- Production OTA endpoint returns HTTP 200 and this exact Android update ID.
- Device: HONOR MTN-NX1, Android 16, Google Play version 1.2.2 (7).
- Device verification: user launched manually (automatic launch blocked by tool
  policy). Old PID 9694 crashed at 15:30:33 while transitioning from the old
  update; PID 10213 opened Home at about 15:30:48 and remained alive through
  the follow-up checks. No subsequent crash appeared in Android exit history.
  Part of the observation was with the display asleep, not continuous foreground
  use. User then opened the project map, saw the new fallback text, and confirmed
  that the app remains working. This establishes receipt of the hotfix on-device.
  No app data was erased and no reinstall was performed.
- [Expo release](https://expo.dev/accounts/kitailo0427/projects/sarke2/updates/415af917-5502-4646-8771-39240bb75b00).

## Android embedded maps: OpenStreetMap (2026-12-17)

Supersedes the external-map fallback and the cancelled Google Maps 1.2.3 plan.
Android now uses local Leaflet 1.9.4 in the already-installed WebView 13.15.0,
with OSM standard tiles. No Google key, billing, native dependency or runtime
change is required: Android runtime remains 1.2.2. Metro must retain its Android
maps adapter; native Google MapView must never mount in the existing binary.
Interactive project maps support pan/zoom, project-pin selection and tap/drag
location picking. Decorative carousel/hero backgrounds remain neutral to avoid
many WebViews, memory pressure and tile prefetch. iOS/web are unchanged.
Tiles are best-effort public infrastructure, subject to OSM usage policy, with
visible attribution, app identification and normal HTTP caching. No offline
packs or bulk downloads. A production-scale provider may be needed if usage grows.
Owner: components/maps/OpenStreetMapView.tsx; canonical geocoder: lib/geocode.ts.
Release details and verification: docs/ANDROID_MAP_CRASH.md.
OSM pre-publication validation (2026-12-17): 12 focused tests cover map events,
invalid bridge payloads, escaped script data, renderer retry, Android resolver,
Android runtime 1.2.2 and the separate iOS config. Local Leaflet was also exercised
in headless Chrome at a 390x600 viewport with all tiles mocked: ready, map click,
marker click, drag and zoom succeeded, attribution visible, zero page errors,
zero real tile requests. Isolated release lint passed. Device verification and
publication identifiers will be recorded after deployment; not yet verified.
OSM bundle verified: entry-516bbb3e71f6df0c868ce5d8fd3908e1.hbc,
7,777,408 bytes. Source map has zero native react-native-maps modules, four OSM
modules and the Android adapter; no unreleased Android Home/font modules.
app.config.ts, eas.json, package.json and package-lock.json match the verified
1.2.2 emergency OTA source byte-for-byte. Both release and main lint passed;
main repeated all 12 focused map tests successfully. Source commit: 81febaf2.
OSM OTA publication confirmed 2026-12-17T12:03:05.073Z:
- Project: @kitailo0427/sarke2; channel/branch production; Android runtime 1.2.2.
- Group: 8c59ccbd-1559-489e-9804-b7001efdb080.
- Android update: 01a283e2-70f1-7e09-8672-64a3d8285c21.
- https://expo.dev/accounts/kitailo0427/projects/sarke2/updates/8c59ccbd-1559-489e-9804-b7001efdb080
- Production manifest endpoint returned HTTP 200 and this exact update ID.
- Google native build was cancelled; no billing activation or Play submission.
- User was asked to restart Hubble, allow download, restart again and open the
  company map. Device interaction/real tile verification is pending at this point.
On-device verification completed 2026-12-17 16:05-16:07 Asia/Tbilisi:
- After explicit user authorization, ADB am start / force-stop / start succeeded.
- Opened The g2g and its map on HONOR MTN-NX1 / Android 16 / Play binary 1.2.2 (7).
- Real OSM tiles and visible attribution loaded, company marker was visible.
- Tapping the marker opened its company card; zoom-in and dragging the map worked.
- PID 28791 stayed alive during the check. No new fatal exception appeared;
  exit history contains only the requested close/restarts after the old 15:30 crash.
- Screenshots: local diagnostics phone-osm-map.png and phone-osm-verified.png.
- The app was left open on the interactive map. No project data was changed.
- Real-device location editing was not saved/tested; bridge tap/drag and browser
  interaction tests cover that behavior without mutating the user's records.
## Visible company-card street maps (2026-12-17)

The neutral Android card background is superseded by ProjectCardMap.android.tsx:
actual OSM streets, a soft light/dark wash, bottom text fade and orange location
pin. iOS retains ProjectCardMap.tsx and its snapshot behavior. Decorative hero
maps now use the same lightweight native image-tile approach. Removed the opaque
Android hero wash that previously concealed the streets.
StaticStreetMap renders only intersecting tiles at one zoom level, with stable
app-identifying headers and persistent disk caching (no timed eviction or cache
bypass). useMapCardVisibility gates loading to the foreground, focused route
and screen-intersecting cards. No WebViews/native Google Maps in carousels and
no offscreen prefetch. Keep OSM attribution visible above masks and card content.
Tile location matches the pin anchor; no company records or coordinates change.
Card-map validation: 5 new tests verify tile coverage/pin alignment/date-line
wrapping, offscreen image gating, identifying request headers and disk caching.
The 5 existing Android map-adapter tests still pass. Both main and isolated
release lint pass. Export entry-928b4855301a9b0e9978bfc2cb580f08.hbc (7,780,300
bytes) contains ProjectCardMap.android.tsx and the static tiles, with zero native
react-native-maps modules and no unreleased Android Home/font changes. Native
configuration/dependencies remain byte-identical to runtime 1.2.2. Source 9623ab1a.
Card background OTA published 2026-12-17T12:16:42.862Z to Android production,
runtime 1.2.2. Update 01a283ee-eb6e-75c6-baab-6d61f19a06c2, group
732ef045-18d0-4a88-b912-f67daa2a4543. Production manifest HTTP 200 returns this
exact update. Phone download completed and reported isUpdatePending=true;
authorized restart applied it. Real-device visual check follows.
https://expo.dev/accounts/kitailo0427/projects/sarke2/updates/732ef045-18d0-4a88-b912-f67daa2a4543
Card-map device check completed 2026-12-17 16:19-16:20 Asia/Tbilisi:
- HONOR MTN-NX1 / Android 16 / Play binary 1.2.2 (7), PID 1791.
- Home company card shows real local street tiles in pale colors, an orange pin,
  readable company name/address and visible OSM attribution. Saved screenshot:
  SarkeDiagnostics/20261217/phone-card-streets.png.
- Project hero also shows real streets (phone-hero-streets.png).
- Tapping the hero opens the functioning interactive OSM map
  (phone-card-map-open.png). No fatal exception or ReactNativeJS error appeared.
- No records were edited. User explicitly confirmed real streets rather than
  a schematic illustration. New Home/icons/font changes remain unpublished.