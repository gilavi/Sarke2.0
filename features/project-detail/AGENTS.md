# project-detail

## Android company design (2026-12-17)

Android now branches to AndroidCompanyDetail from the existing orchestrator,
with HomeThemeProvider in `app/projects/[id].android.tsx`. CompanyHero uses real
OSM image tiles; CompanyActions shares the seven Home images and preserves the
project ID. CompanyReminders uses real calendar schedules; CompanyDocuments
uses buildCompanyDocuments to merge completed records. The full original
sections remain in ProjectRecordSections, expanded by the documents “all” link.
Existing logo/edit/file/deletion handlers remain in ProjectDetail. iOS retains
its old hero/actions. Never mount native Google Maps in Android runtime 1.2.2.
See [company release notes](../../docs/ANDROID_COMPANY_REDESIGN.md).


Risk/PPE creation now delegates to `features/risk-assessment/useCreateRiskAssessment.ts`,
shared with the Android Home company picker; the existing offline/cache path is preserved.

## What this module does
The full project-detail screen — header arch with logo + map preview,
files, then per-record-type sections (inspections, briefings,
incidents, reports, orders, breathalyzer logs).
Backs the `app/projects/[id].tsx` route.

The crew/participants surface (quick-action button, the
`/projects/[id]/participants` page, and the bottom roles section that
used `RoleSlotList`/`RoleSlotSheet`) was removed in 2026-06 — it was a
leftover signer-collection flow no longer in use. The `crew` column on
`projects` is left untouched; it's simply no longer edited from here.

## Public API (from index.ts)
- `ProjectDetail` — default export; renders the entire screen.

## Internal files
- `ProjectDetail.tsx` (~625 lines) — the orchestrator. Owns the
  edit/template/file/inspection mutation handlers, the project
  screen tour, the map hero JSX (small inline `<MapView>` preview),
  the hero logo + info JSX, the quick actions row, and composes
  every section card. Renders the arch + scroll header.
  The map hero mirrors the home `ProjectCard`: `liteMode` + all
  `shows*={false}`, a `styles.mapDesaturate` overlay
  (`#808080` / `mixBlendMode: 'saturation'`, scoped by `isolation:
  'isolate'` on the hero) to strip colour, and a custom centred
  breathing accent pin (`styles.mapDot` + the `breathe` shared value)
  instead of a `<Marker>` — Markers don't render in `liteMode`. The
  hero logo reuses the `ProjectAvatar` palette (electric-yellow fill,
  black initials, black edit badge with white icon).
- `ProjectArchHeader.tsx` — `useArchAnimation(loaded)` hook (mount +
  scroll-driven SVG bezier morph + logo fade-in) and
  `ProjectArchSvg({ archProps, fill })`. Owns the
  `SCREEN_W / SVG_H / SVG_EDGE_Y` constants.
- `LoadingSkeletonScreen.tsx` — rendered before the project +
  queries are hydrated (`!loaded && !project`).
- `ProjectMapModal.tsx` — full-screen "projects on the map" modal +
  `useProjectMapModal(currentProject)` hook owning its
  visibility/selected/cardAnim/allProjects state. The orchestrator
  passes the returned state object to the component.
- `useProjectDetailData.ts` — single hook owning 3 useState
  declarations (project / templates / files mirrors for mutation
  paths), 8 React Query hooks, 3 useEffect state-syncs, and the
  `loaded` + `pending` exposure. `loaded` flips true as soon as
  `projectQ` resolves (hero + arch animate immediately). `pending`
  is a per-section flag object (`project`, `inspections`,
  `incidents`, `briefings`, `reports`, `files`, `orders`,
  `breathalyzer`) consumed by each section so they render their own
  `SkeletonRow`s while their own query is in flight. The inspection
  list now comes from a single RPC
  (`useUnifiedInspectionsByProject`) rather than 10 parallel per-type
  queries — see the `unifiedInspections.ts` note below.
- `unifiedInspections.ts` — re-exports the `UnifiedInspection` type
  alias and owns `deleteUnifiedInspection` (swipe-delete dispatch).
  `buildUnifiedInspections` was removed — the unified list now comes
  pre-merged from `get_project_inspections_unified()` (one RPC vs.
  10 per-type queries), keyed off `inspections.type` from the
  identity-unification migration. `deleteUnifiedInspection` takes a
  `removeFromCache(id)` callback so the project-detail screen can
  optimistically mutate the unified-query cache via
  `queryClient.setQueryData`.
- `styles.ts` — `getStyles(theme)` factory.
- `sections/InspectionsSection.tsx` — header + 3-item preview +
  view-more + swipe-delete for the unified inspection list. Rows are
  the shared `components/InspectionRow` (same component the home
  screen uses) rendered with `inset={0}` so they sit flat inside the
  section card with full-width dividers, matching the home list.
- Row styling is now unified across **all** sections: `styles.listRow`
  (and the twin in `components/projects/ProjectRowHelpers.tsx` +
  `UpcomingSection`) is a flat, transparent row with a 0.5px
  `listRowBorder` hairline divider — the same visual language as
  `InspectionRow` and the home "recent activity" list. The old
  `surfaceSecondary` rounded "pill" rows (the boxes-in-boxes look)
  were removed. Each section draws the divider on every row except the
  last visible one (`i < preview.length - 1 || overflow.length > 0`);
  the trailing `ViewMoreRow` never draws one. Sections are **flat** —
  `sectionCard` is an empty style (no surface box, no inner padding); content
  sits flush at the page gutter (the host wraps sections in
  `paddingHorizontal: 20`), so titles/rows line up with the rest of the screen
  (no per-row horizontal padding; sections separated by the host's `gap: 16`).
- `sections/IncidentsSection.tsx` — incidents card.
- `sections/BriefingsSection.tsx` — briefings card.
- `sections/ReportsSection.tsx` — reports card.
- `sections/FilesAndOrdersSection.tsx` — combined card showing
  generated orders (read-only) + uploaded files (swipe-to-delete,
  tap-to-open) under one section card on the screen.
- `sections/BreathalyzerSection.tsx` — breathalyzer log card.

## Gotchas / non-obvious things
- **Sections are completed-only** (the records redesign): each section filters
  to `status === 'completed'` (drafts live in [`features/drafts/`](../drafts/),
  reached from the More tab) and carries no draft/completed status chrome.
  `BriefingsSection` renders the shared status-free `BriefingRow`;
  `ReportsSection` renders a **full-bleed horizontal `ReportCardRail`** of
  cover-photo cards (not rows) — and is the one section rendered **without** a
  wrapper View (so the rail scrolls edge-to-edge to the screen; a gutter-aligned
  header + `bleed=20`/`gutter=20` rest the cards flush at the page gutter).
  Overflow + "ყველას ნახვა" lead to
  `/projects/[id]/reports` (a `ReportCardGrid`); `FilesAndOrdersSection` uses the
  shared `OrderRow`;
  `InspectionsSection` omits the avatar status dot. Header counts reflect
  completed records only.
- `ProjectDetail.tsx` is still over the 300-line target. The
  remaining bulk is the map hero JSX + logo/info hero JSX + several
  file/upload action handlers + the EditProjectSheet / CustomDropdown
  modals. A follow-up could pull those into a `ProjectHero.tsx` and
  a `useProjectFileActions` hook — out of scope for v2.
- The data layer (`useProjectDetailData`) mirrors React Query results
  into local state so older mutation paths (file upload/delete,
  swipe-delete in inspection sections) keep working via setters.
  Switching to pure query-cache mutations is a separate change.
- Adding a new equipment inspection type now only requires the
  parent `inspections.type` tag to be in sync (set by
  `create_equipment_inspection` RPC and the unify-identity migration)
  — the per-source useState / merge-builder / per-source delete
  switch are all gone. `routeForInspection` still needs a new branch
  per type, and `lib/inspection/registry.ts` still needs the create
  entry.
- The hero is anchored to an SVG arch path. `SCREEN_W / SVG_H /
  SVG_EDGE_Y` and the `logoContainer` `marginTop: -86` are tuned to
  the bezier peak — change either and the avatar will float off the
  arch.
- The map modal's `useProjectMapModal` lazy-loads `allProjects` on
  first `open()` so the hero render path doesn't pay for it.

## Canonical helpers used (from lib/)
- `lib/services` — `projectsApi`, `projectFilesApi`, `questionnairesApi`.
- `lib/apiHooks` — `useUnifiedInspectionsByProject` (consumed inside
  `useProjectDetailData`; the per-source `use*InspectionsByProject`
  hooks were deleted once the per-project "all inspections" screen —
  their last consumer — moved to the same unified RPC).
- `lib/inspection/registry` — `inspectionRegistry` for category →
  create() routing.
- `lib/inspectionRouting` — `routeForInspection`.
- `lib/inspectionDelete` — `deleteInspectionBySource` (via
  `unifiedInspections.ts`).
- `lib/briefingsApi`, `lib/ordersApi`.
- `lib/projectLogo` — `pickProjectLogo`.
- `lib/theme`, `lib/toast`, `lib/errorMap`,
  `lib/formatDate`, `lib/logError`, `lib/accessibility`.
- `hooks/usePhotoPicker`.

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
