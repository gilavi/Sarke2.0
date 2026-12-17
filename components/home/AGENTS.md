# home

Android Home uses `features/android-home`. Its flexible company cards pass
`stretchMask` to ProjectCardMap so the gradient covers taller text layouts.
Android's gray wash has opacity 0.12: without web blend mode an opaque wash
would hide the map. iOS snapshot and existing mask behavior are unchanged.
New Home passes `marker="pin"`; other callers keep the breathing dot.

## What this module does
Pieces specific to the home tab — primarily the project picker
bottom sheet that lets the user start an inspection without first
navigating into a project detail screen.

## Public API
- `ProjectCard` — small project row used in the home list / picker.
- `ProjectPickerSheet` — bottom sheet that lists projects and emits
  the chosen one.

## Internal files
- `ProjectCard.tsx`, `ProjectCardMap.tsx` (the card's monochrome map
  backdrop — snapshot/live-map switch + radial mask + pulsing dot),
  `ProjectPickerSheet.tsx`.

## Gotchas / non-obvious things
- `ProjectCard`'s map background is a **cached raster snapshot** on iOS,
  not a live map: `useMapCardSnapshot` (hooks/) resolves a PNG from disk;
  only on a cache miss does the live `MapView` mount, capture one
  snapshot via `onMapReady` → `takeSnapshot`, and unmount once the image
  has drawn. Don't "simplify" it back to an always-mounted `MapView` —
  on iOS `liteMode` is a no-op and Home used to hold up to 8 live
  MKMapViews (~15–30 MB each). Android keeps the cheap `liteMode` map
  (the hook is inert there). The monochrome look (desaturation layer +
  radial SVG mask + pulsing location dot) is a brand element — keep it
  on top of whichever layer renders. The dot's breathing pulse is
  cancelled on unmount and stilled under reduce-motion.
- `ProjectPickerSheet` is the entry point for "start inspection from
  home". It calls into the inspection registry via the parent
  callback, so adding a new equipment type doesn't require touching
  this folder — only `lib/inspection/registry.ts`.
- The home tab's projects + recent-activity sections (in
  `app/(tabs)/home.tsx`) use the
  `(q.isFetching || !q.isFetched) && data.length === 0` skeleton
  guard rather than `q.isLoading`. Don't revert — `isLoading` flips
  false the moment the very first fetch settles (even with `[]` from
  a racy pre-JWT call) and the empty-state card flashes in place of
  the skeleton until pull-to-refresh. See CLAUDE.md "Loading states"
  and docs/reports/BUG_REPORT.md "Home shows empty projects after first login".
- `ProjectPickerSheet`'s new-project form keeps the address text and
  the map pin in sync: the address field is `GeocodingAddressInput`
  (type → pin) and the map overlay's `MapPicker` reverse-geocodes a
  tapped pin → address. Don't reach for `expo-location` (removed
  2026-06) — geocoding is the Nominatim HTTP path in `lib/geocode.ts`.
  The header back/✕ are the shared `HeaderBackButton` /
  `HeaderCloseButton`, not raw icons.

## Canonical helpers used
- `lib/theme`, `lib/services`, `lib/geocode`, `lib/accessibility`
  (`useAccessibilitySettings` for the reduce-motion gate).
- `hooks/useMapCardSnapshot` — cached map raster for `ProjectCard`
  (see docs/primitives.md → "Decorative map card → cached snapshot").
- `components/BottomSheet`, `components/primitives/A11yText`,
  `components/ProjectAvatar`, `components/HeaderBackButton`,
  `components/HeaderCloseButton`, `components/inputs/GeocodingAddressInput`.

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

## Native Maps restoration (1.2.3, build in progress)

Android 1.2.3 restores native Maps with GOOGLE_MAPS_ANDROID_API_KEY injected
from EAS production. Remote Android builds reject a missing/malformed key.
Runtime 1.2.2 retains its separately published safe fallback OTA; iOS is unchanged.
See docs/ANDROID_NATIVE_MAPS_RELEASE.md for build/publication status.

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