# Android embedded maps

## What this module does
Provides interactive OSM maps without constructing Google native MapView.
Compatible with the existing Android 1.2.2 binary and its WebView 13.15.0.

## Public API
- OpenStreetMapView: coordinate/marker model, validated event callback, native style.
- MapHandle.animateToRegion: recenter the existing document without reloading.

## Internal files
- mapDocument.ts: local HTML, tile layer, marker interactions and attribution.
- mapProtocol.ts: typed messages, coordinate validation and safe script encoding.
- leafletAssets.ts: unmodified Leaflet 1.9.4 dist JS/CSS, encoded as strings.
  Vendored from the existing web-app/node_modules/leaflet distribution.
- LEAFLET-LICENSE: upstream BSD license. No runtime CDN downloads.

## Gotchas
Metro redirects Android react-native-maps to shims/react-native-maps.android.tsx.
Keep that boundary: runtime 1.2.2 has no native Google Maps key and would crash.
Decorative cards use cached image tiles, never WebViews. Only a visible
map loads tiles. No offline/bulk prefetch. Keep the OSM attribution visible,
identifying User-Agent and default HTTP caching. Public tiles have no SLA:
https://operations.osmfoundation.org/policies/tiles/ . Browser tests must mock
tile responses rather than pan/zoom headlessly against the public service.
Do not load remote HTML/scripts or accept arbitrary navigation/bridge messages.

## Canonical helpers
lib/geocode.ts remains the geocoder; MapPicker owns pin/address state.
A11yText and Button own native error/retry UI. iOS and web are unchanged.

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