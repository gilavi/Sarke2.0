## 2026-12-21: Owner administration

The existing console now has Overview, Users and Support navigation. Owners can
see all current account/package counts, search paginated customers and grant
permanent full access after confirmation. Operators retain support-only access.
No payment, password or role change is part of a package grant. See SUPPORT_CONSOLE.md.

## 2026-12-21: Support console and permanent owner access

Android support chat beside the bell, private file exchange, MFA-protected staff inbox and a server-managed lifetime principal entitlement. See [SUPPORT_CONSOLE.md](SUPPORT_CONSOLE.md).

## 2026-12-21: Account erasure

See [ACCOUNT_DELETION.md](ACCOUNT_DELETION.md): Storage-first resumable deletion, atomic Auth/DB erasure, stale-session/write guards and device cleanup. No deleted-user archive; bank records, exported copies and provider backups/logs are outside immediate erasure.

# AI Agent Briefing — Hubble

> Android's price label lives in activation/policy.ts and is parity-tested against the server offer; Metro must not import supabase/ server files.

> 2026-12-21: package price is now 24.99 GEL / 30 days. New checkout requires the displayed price in integer tetri; historical orders retain their original amount. See PACKAGE_PRICE_2499.md.

> 2026-12-21: paid-only packages; no PDF quantity cap. Inactive/expired packages require activation. See PAID_PACKAGE_ONLY.md.

> 2026-12-17: profile activation is live on web and Android production (runtime
> 1.2.2, update 01a28591-aad6-73f7-96f7-36d37fa2f2bb). See PROFILE_ACTIVATION.md
> for verification evidence, source commits and rollback. No real charge made.

> Android profile activation: see [flow and deployment notes](PROFILE_ACTIVATION.md).
> New 0.50 GEL / 30-day checkout uses one-time same-user web handoffs and atomic
> bank-verified grants. Do not publish the mobile gate before checkout is live.

> Android launch now has an offline particle-to-logo intro. `features/startup`
> owns the finite overlay; session/fonts/router mount concurrently underneath.
> See [startup notes](ANDROID_STARTUP_INTRO.md). Native splash/iOS are unchanged.

> Android company detail now follows the supplied light/dark/video design.
> Read [company redesign notes](ANDROID_COMPANY_REDESIGN.md) for project-aware
> actions, genuine reminder data, expanded legacy records and release status.
> Inspection titles/questions expand fully on Android; no native change.

> Android inspection photos: `InspectionTypeAvatar` resolves the platform artwork
> module and accepts templateId. Large loader shares `bobcat` but has canonical
> ID `44444444-4444-4444-4444-444444444444`; never replace the entire bobcat category
> with its image. Seven supplied photos are in `assets/images/inspection-actions`.

> Android Home now lives in `features/android-home`, selected by `home.android.tsx`.
> Base Home remains iOS/web. Read [Android Home notes](ANDROID_HOME_REDESIGN.md)
> for video-ordered final assets, scoped Noto Georgian/palette, whole-word labels,
> project-aware risk/PPE/docs actions and validation. Browser review uses fixtures.

> Android sign-in maintenance: `EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL` is a
> bundle-time UTC deadline. New auth is paused only on Android; existing sessions
> continue. It expires automatically and can be cleared with a fresh OTA. Read
> [ANDROID_AUTH_MAINTENANCE.md](ANDROID_AUTH_MAINTENANCE.md) before activation.

> Android release setup (2026-12-15): use `expo:android:info`, `build:android`, and
> `update:android` npm scripts. These explicitly select `@kitailo0427/sarke2` via
> `SARKE_PLATFORM=android`; default/iOS configuration is unchanged. Android was
> aligned to verified build `1.2.2 (7)` on 2026-12-16 after comparing native
> sources with its EAS fingerprint. See [ENVIRONMENTS.md](ENVIRONMENTS.md).

**Purpose:** Quick reference for AI agents working on this codebase  
**Updated:** 2026-06-17 | Branch: `main`  
**Full context:** See [`ONBOARDING.md`](../ONBOARDING.md) in the repo root for the complete guide.

---

## Core Facts

**Project Type:** Expo (React Native) mobile inspection app + two web codebases  
**Primary Language:** Georgian (ქართული) UI — i18n via react-i18next (`locales/ka.json` + `locales/en.json`, `lib/i18n.ts`); ka is primary/fallback. Older screens still carry inline Georgian strings; new user-facing text goes through i18n  
**Target Users:** Safety experts conducting equipment/scaffolding inspections on Georgian construction sites  
**Backend:** Supabase (Postgres + Auth + Storage). Production project `seskuthiopywrgntsgfw` is shared by all three frontends. A **staging** tier (second Supabase project + `APP_ENV`-driven `app.config.ts` + `develop`/`main` branch model) is mid-rollout — see [ENVIRONMENTS.md](ENVIRONMENTS.md); staging is not live until the external setup steps there are done.  
**Architecture:** Feature-sliced. Modules live in `features/<name>/` with co-located `AGENTS.md` per folder; `app/` route files for large flows are thin orchestrators that re-export from `features/`.  
**Account deletion:** Implemented end-to-end via Edge Function `delete-account` + `ON DELETE CASCADE` FKs on all user-owned tables. App Store Review Guideline 5.1.1(v) compliant on the data-deletion axis.
**Marketing site (`web-app/`):** The logged-out landing is a multi-page marketing site (`/`, `/about`, `/pricing`, `/legislation`, `/contact`) sharing one `MarketingLayout`; logged-in users redirect to `/home`. `/legislation` is the PUBLIC regulations/blog page — distinct from the PROTECTED `/regulations` dashboard route. The `/contact` page has a live AI support chatbot backed by the `ai-chat` Edge Function (Anthropic Haiku proxy, `verify_jwt = false`, needs the `ANTHROPIC_API_KEY` secret + manual `supabase functions deploy ai-chat`).
**Function search_path:** All public Postgres functions have `SET search_path = public, pg_catalog`. Functions invoked from `auth.admin` operations run with restricted search_path and fail to resolve unqualified public-schema types without this pin — see migration `supabase/migrations/20260525180000_pin_function_search_paths.sql` for the precedent and the bug it fixed.
**Signatures:** Single unified flow on the **inspection result screen** (post-completion). One creator signature (captured digitally, never persisted) + N empty hand-sign slots rendered in the PDF for printed-page signing. Captured base64 lives in component state only — never to Supabase storage, any DB column, AsyncStorage, MMKV, SecureStore, or the file system. See [`features/signatures/AGENTS.md`](../features/signatures/AGENTS.md) and the cleanup migration `supabase/migrations/20260526002032_remove_persisted_inspection_signatures.sql`.
**Inspection identity:** All 10 inspection types share a parent row in `public.inspections` (keyed by UUID, `type` column tags the variant). Equipment-specific data lives in `<type>_inspections` with FK to the parent (ON DELETE CASCADE). Shared tables (`inspection_attachments`, etc.) FK to `inspections.id` only. New equipment creates go through the `create_equipment_inspection` RPC for the parent row + a regular insert for the equipment row. Migrations `20260527001240_unify_inspection_identity.sql` + `20260527001241_create_equipment_inspection_rpc.sql` (pending manual apply).
**Payments:** BOG (Bank of Georgia) e-commerce subscription live with production keys as of 2026-06-11. Price is currently ₾1/month (test rate). Purchasing is **web-only**: `https://hubble.ge/app/#/subscribe` → `create-bog-order` Edge Function → BOG gateway → `bog-payment-callback` webhook. The mobile app contains **no purchase UI** (Apple guideline 3.1.1 / Google Play — stripped 2026-06-12): at the free limit it shows the neutral `SubscriptionNotice` and auto-unlocks when `users.subscription_status` flips to `active` (`lib/usePdfUsage.ts`). See [docs/payments.md](payments.md).  
**Source:** https://github.com/gilavi/Sarke2.0

---

## Technology Stack

```
Mobile:
├─ Expo SDK 54 + React Native 0.81 + React 19
├─ New Architecture (Fabric + TurboModules) — enabled
├─ expo-router (file-based routing)
├─ TypeScript
├─ react-native-signature-canvas (signatures)
├─ expo-print + expo-sharing (PDF export)
├─ expo-image-picker (photo capture)
└─ react-native-keyboard-controller (keyboard management)

Web-App (dashboard):
├─ Vite + React 19 + TypeScript + Tailwind CSS
├─ Radix UI (shadcn-style primitives), React Query, React Router v6 HashRouter
├─ three.js + @react-three/fiber (3D SafetyGuide), Leaflet (maps), Recharts
└─ Supabase JS client

Web (signing page):
├─ Vite + React + TypeScript
└─ Hash routing — do NOT change base path (breaks SMS links)
```

---

## Branch State

- **`main`** — active development branch. Web deploys (`deploy-web.yml`, `deploy-web-app.yml`, `docs.yml`) trigger on push to `main`, so **a commit here ships to production**.
- **`ios-legacy`** — native SwiftUI iOS port. Not maintained from `main`; don't modify it from here.

> Don't pin commit hashes in this doc — they rot immediately. Run `git log --oneline -20` for current state.

---

## Directory Structure

```
Hubble/
├── app/                              # expo-router routes (mobile)
│   ├── (auth)/                       # login, register, forgot, reset
│   ├── (tabs)/                       # home, projects, regulations, more
│   ├── projects/[id]/                # project detail + signer
│   ├── inspections/
│   │   ├── [id].tsx                  # Inspection result screen (WebView PDF)
│   │   ├── bobcat/[id].tsx           # Bobcat/Large Loader wizard
│   │   ├── excavator/[id].tsx        # Excavator wizard
│   │   ├── general-equipment/[id].tsx
│   │   ├── cargo-platform/[id].tsx   # Cargo platform wizard
│   │   ├── safety-net/[id].tsx           # Safety net wizard (multi-device)
│   │   ├── mobile-ladder/[id].tsx        # Mobile ladder wizard (multi-device)
│   │   ├── fall-protection/[id].tsx      # Fall protection wizard (multi-device, 4-state checklist)
│   │   ├── forklift/[id].tsx             # Forklift wizard (3-step, 39 items, extended sig)
│   │   └── lifting-accessories/[id].tsx  # Lifting accessories wizard (multi-device)
│   ├── orders/
│   │   ├── new.tsx                   # Order creation wizard (4 document types)
│   │   └── [id].tsx                  # Order success screen
│   ├── briefings/, incidents/, reports/
│   └── _layout.tsx
│
├── components/                       # Shared UI + feature components
├── lib/                              # Services, PDF builders, utilities
│   ├── inspection/                   # Shared schema-driven inspection PDF engine
│   │   ├── pdf.ts / renderMobile.ts  # synchronous renderer + mobile photo wrapper
│   │   ├── schema.ts / pdfStyles.ts  # InspectionSchema<T> + BASE_PDF_CSS
│   │   └── schemas/                  # per-type descriptors (excavator, forklift, generalEquipment, cargoPlatform, …)
│   ├── bobcatService.ts
│   ├── excavatorService.ts
│   ├── generalEquipmentService.ts
│   ├── cargoPlatformService.ts
│   ├── orderPdf.ts                   # 4 order PDF builders
│   ├── pdfShared.ts                  # embedInspectionPhotos, escHtml, fmtDate
│   ├── pdfSecurity.ts / pdfGate.ts
│   ├── bogPayment.ts
│   └── inspectionRouting.ts
│
├── types/
│   ├── models.ts                     # All DB types + OrderDocumentType + OrderFormData
│   ├── cargoPlatform.ts              # CP_ITEMS, CPResult, CargoPlatformInspection
│   ├── safetyNet.ts                  # SN_ITEMS, SNResult, SafetyNetInspection
│   ├── mobileLadder.ts               # ML_ITEMS, MLResult, MobileLadderInspection
│   ├── fallProtection.ts             # FP_CHECKLIST_ITEMS, FPResult, FallProtectionInspection
│   ├── forklift.ts                   # FORKLIFT_ITEMS, ForkliftResult, ForkliftInspection
│   └── liftingAccessories.ts         # LA_ITEMS, LAResult, LiftingAccessoriesInspection
│
├── supabase/migrations/              # 0001–0053 + timestamp-prefixed migrations from 2026-05-25 onward; NOTE duplicate-numbered files at 0044/0045/0046 (branch merge)
│
├── web-app/                          # Dashboard + public marketing site (Vite + React)
│   └── src/
│       ├── pages/                    # 35+ page components
│       ├── pages/landing/            # Multi-page marketing site sections (Home/About/Pricing/Legislation/Contact); MarketingLayout wraps them with shared navbar/footer/overlays
│       ├── features/inspections/     # equipment detail engine (useEquipmentDetail + shared widgets)
│       ├── lib/data/                 # Data layer (one file per entity); ai-chat.ts → ai-chat Edge Function
│       └── components/              # UI components incl. SkeletonCard.tsx, marketing/ChatWidget.tsx
│
├── web/                              # Signing page (Vite + React)
│
├── ONBOARDING.md                     # Full AI guide (read this first)
├── CLAUDE.md                         # Dev workflow rules
├── README.md                         # Project overview
├── docs/reports/                     # Historical session/QA/bug reports (BUG_REPORT.md etc.)
└── docs/
    ├── AI_BRIEFING.md                # This file
    ├── WHATS_NEW.md                  # Changelog
    ├── primitives.md                 # Canonical helpers — read before adding new ones
    └── payments.md                   # BOG payment end-to-end flow
```

---

## Orders / ბრძანებები System

Single `orders` table (`document_type text`, `form_data jsonb` — no per-type tables, no CHECK constraint on type).

| Type key | Label | Signing |
|---|---|---|
| `labor_safety_specialist` | შრომის უსაფრთხოების სპეციალისტის დანიშვნა | none |
| `alcohol_control` | ალკოჰოლური და ნარკოტიკული თრობის კონტროლი | none |
| `fire_safety_order` | სახანძრო უსაფრთხოებაზე პასუხისმგებელი პირის დანიშვნა | 2-sig (director → appointed) |
| `fire_safety_order_enterprise` | საწარმოს სახანძრო უსაფრთხოებაზე... | 2-sig + position + ID number |

---

## Key Inspection Types

| Category | DB Table | UUIDs | Wizard |
|---|---|---|---|
| Generic (facade, harness, scaffold) | `inspections` | system templates seeded | `app/inspections/[id].tsx` |
| `bobcat` | `bobcat_inspections` | 33333333 / 44444444 | `app/inspections/bobcat/[id].tsx` |
| `excavator` | `excavator_inspections` | 55555555 | `app/inspections/excavator/[id].tsx` |
| `general_equipment` | `general_equipment_inspections` | 66666666 | `app/inspections/general-equipment/[id].tsx` |
| `cargo_platform` | `cargo_platform_inspections` | 77777777 | `app/inspections/cargo-platform/[id].tsx` |
| `safety_net_inspection` | `safety_net_inspections` | 88888888 | `app/inspections/safety-net/[id].tsx` |
| `mobile_ladder_inspection` | `mobile_ladder_inspections` | bbbbbbbb | `app/inspections/mobile-ladder/[id].tsx` |
| `fall_protection_inspection` | `fall_protection_inspections` | cccccccc | `app/inspections/fall-protection/[id].tsx` — 4-state checklist (✓/✗/Z/N) |
| `lifting_accessories_inspection` | `lifting_accessories_inspections` | aaaaaaaa | `app/inspections/lifting-accessories/[id].tsx` |
| `forklift_inspection` | `forklift_inspections` | dddddddd | `app/inspections/forklift/[id].tsx` — 39-item checklist, 13-row summary, extended signature |

### Project selection (no in-flow project step)
Equipment inspections are created **with a project already attached** (DB
`project_id` is `NOT NULL`), so there's no in-flow project-pick step. Launching
**from a project** creates the row immediately and opens on the first real step.
Launching **from Home** routes to `app/inspections/new.tsx` — a lightweight
screen where project selection is the first full-screen step; it creates the row
lazily once a project is chosen (via `lib/inspection/registry.ts`), then
`router.replace`s into the real flow. Multi-item flows (fall-protection devices,
harnesses) share `components/inspection-parts/ChipNavStrip` for jump-navigation
between sub-items. The briefing (ინსტრუქტაჟი) signing screen reuses the same strip
as a per-participant signing roster (`dotMode="check"` for monochrome status).

---

## Workflow Rules (from CLAUDE.md)

- Always update docs in the **same commit** as code changes
- Run `npm run lint` before committing (tsc + check-primitives.mjs)
- Read `docs/primitives.md` before adding any new `lib/` file or component wrapper
- Fix the canonical primitive instead of adding a sibling
- Mark bugs resolved in `docs/reports/BUG_REPORT.md` — never delete entries

---

## Georgian Localization Rules

**All UI strings are inline Georgian. Do not translate.**

Polite form always: `შეიყვანეთ`, `აირჩიეთ`, `დააჭირეთ`, `დაამატეთ`, `შეამოწმეთ`

| Term | Georgian |
|---|---|
| Inspection artifact | შემოწმების აქტი |
| Email | ელ-ფოსტა |
| PDF artifact | PDF რეპორტი |
| Scaffold | ხარაჩო |
| Harness | ქამარი |

---

## Development Commands

```bash
# Mobile
npm install --legacy-peer-deps
npx expo start

# Web dashboard
cd web-app && npm install && npm run dev   # localhost:5173/Sarke2.0/app/

# Lint
npm run lint        # tsc --noEmit + check-primitives.mjs
```

---

## Common Pitfalls

| Pitfall | Solution |
|---|---|
| Adding a new `KeyboardAvoidingView` | Import from `react-native-keyboard-controller`, not `react-native`. Use `KeyboardSafeArea` wrapper. |
| Adding a new image helper | Read `docs/primitives.md`. Fix the canonical owner. |
| Hardcoding a storage bucket name | Use `STORAGE_BUCKETS` constant |
| Adding a new order type | No migration needed — `document_type` is plain text, `form_data` is jsonb |
| Forgetting signature base64 prefix | Order signatures strip `data:image/png;base64,` before storing; re-add it for `<img src>` |
| Typecheck failing | Expected. See CLAUDE.md. Note new failures but don't block on them. |
| Adding page transitions in `AppShell` | Keep `<AnimatePresence mode="wait" initial={false}>`. Never branch with two `motion.div`s sharing the same `key` — exits never reconcile and the DOM accumulates one ghost copy per navigation (BUG-20, fixed 2026-05-26). One `motion.div` per `AnimatePresence`; vary props with conditionals, not separate elements. |
| Scaffold vs harness in inspections-table rows | The `inspections` table holds 4 categories (`harness`, `xaracho`, `mobile_scaffold`, `mobile_scaffold_n3`). Always read `template[0]?.category` from the joined `template:templates(category)` to set the row type — hardcoding `'harness'` (or `'inspection'`) gives every scaffold row a harness badge. Pattern in `History.tsx`, `Inspections.tsx`, `InspectionsSection.tsx`, `ProjectActivityWidget.tsx`. |
| Empty-state flashes on a screen the user has data on | Use `useListLoadState(q, count)` from `hooks/useListLoadState.ts` (`'data' \| 'skeleton' \| 'offline' \| 'empty'`), not `q.isLoading`/`q.isPending` and not the old inline `(isFetching \|\| !isFetched)` recipe (now banned by check-primitives — it skeletons forever on an offline paused query). For user-scoped queries also add a `staleTime: 0` prefetch in `lib/session.tsx` so a racy empty value from a previous boot can't outlive login. See `app/(tabs)/home.tsx`, `app/(tabs)/projects.tsx` for the canonical wiring. |
| Screen hangs on skeleton / blank when offline | React Query's `onlineManager` is NetInfo-wired (`lib/queryClient.ts`), so offline queries sit at `fetchStatus: 'paused'`. Any gate on `isFetched` alone never settles offline — treat `paused` as settled (see `components/FlowProjectPicker.tsx`) and render `components/OfflineEmptyState.tsx` for paused-uncached lists. Session boot is offline-first via `lib/sessionBootstrap.ts` (stored session + `@profile:<id>` cache). |

---

**Full context → [`ONBOARDING.md`](../ONBOARDING.md)**  
**Last sync:** 2026-06-11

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
## Full Android Home release — 2026-12-17
The full Home/icon/font/inspection-artwork update is published and phone-tested on
Android production runtime 1.2.2, including the verified OSM map fixes. Earlier
local-only status elsewhere in this document is historical. Current validation/publication/device
results: docs/ANDROID_HOME_RELEASE_20261217.md. 126 focused tests and lint pass.
## Inspection picker labels and artwork — 2026-12-17
Android picker cards now show ამწე კრანი, ღვედი and ციცხვიანი დამტვირთველი (ბობკატი).
The supplied Bobcat JPEG and transparent fall-protection PNG replace those two
category images; the large-loader image/name remain distinct. Picker labels are
presentation-only: database titles, inspection routing and formal PDFs are unchanged.
`HIDE_MOBILE_SCAFFOLD_N3` in TemplatePickerStep temporarily hides that category on
Android. Set it to false to restore it. Filter by category, never UUID: the legacy
N3 migration uses the same UUID as the large-loader template. Existing acts remain
accessible. iOS picker labels/visibility and artwork remain unchanged.
Published Android production runtime 1.2.2 at 2026-12-17T12:57:58.136Z.
Update group: e303463c-e149-4b41-97fa-8d9af505f5d1.
Update ID: 01a28414-b078-7774-b788-717d0bea59a0; source commit 2f14bff0.
Lint and 21 focused tests passed. Export and asset/native-map checks passed;
production manifest serves this update (HTTP 200). User restarted the app manually
because the tool policy blocked force-stop/start. On-device validation at 17:00
confirmed all three renamed cards and both replacement images. Process 18692 had
no FATAL EXCEPTION or ReactNativeJS error. N3 is absent from the picker; the large
loader remains visible. No inspection was created. Bobcat's long caption was
ellipsized by Selector's default two-line limit: the follow-up enables unlimited
wrapping on Android inspection cards only (gridLabelLines=0). Follow-up published 2026-12-17T13:04:14.167Z, runtime 1.2.2 Android production.
Group a5832c46-da20-438d-a084-fbe1748f5168; update
01a2841a-6d57-755b-9b91-a18b126feb84; source 987ac1ef.
Lint and 12 picker/Selector tests passed after the wrapping change. Android export,
asset/native checks and production-manifest ID verification passed (HTTP 200).
A narrower foreground-only am start was allowed after renewed user authorization;
PID 22902 still displayed the prior two-line caption. The final caption fix is
published but its device activation remains unverified; all requested images and
names were visually verified on the preceding update. No further force-stop
attempt or alternative process-killing method was used after the policy rejection.

Account-erasure follow-up: resume pending device cleanup before new authentication; after startup cleanup, validate the current session instead of permanently suppressing future sign-ins.
