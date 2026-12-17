# Android company page — 2026-12-17

User references: `ჩემი  კომპანიის შიდა  გვერდი/ახალი ფორმატი (1).jpg`,
`ახალი ფორმატი (2).jpg` and the 27.6-second `ვიდეო მაგალითისთვის.mp4`.
Light and dark company detail now use the Home Noto Georgian typography and
palette through the Android-only project route and scoped HomeThemeProvider.

## Behavior

- Real OSM streets in the hero, safe-area-visible attribution, back/edit buttons,
  overlapping company logo, full company name/address, interactive map link.
- Seven horizontally scrolling Home actions, in Home order. All carry the
  current company ID. Risk/PPE use the existing offline-capable draft creator
  only after a tap; merely visiting a company creates nothing.
- Reminders use actual calendar events for this project. Only real deadlines
  and overdue counts are shown; the mockup's risk/PPE sample deadlines are not
  fabricated. No scheduled events means no reminder panel.
- The overview merges completed inspections, briefings, risk/PPE, orders and
  incidents by date. Two latest records are shown with complete titles.
  “ყველას ნახვა” expands the original record-management sections, including
  uploaded files and breathalyzer logs; edit/delete/upload handlers are retained.
- Reports use the canonical completed-report rail with actual covers and dates.
  No records yields an honest empty state; pull-to-refresh reloads project data.
- Query-backed overview sections distinguish loading, offline, empty and data.
- Android inspection picker already has unlimited title lines. Inspection list
  titles/subtitles and checklist labels/descriptions now expand too. Checklist
  answers sit below the full-width question; iOS layout/line limits are preserved.

## Ownership and release

New components live in `features/project-detail`; the legacy orchestrator shrank
by extracting ProjectRecordSections. Platform entry: `app/projects/[id].android.tsx`.
No native dependency/configuration, database, auth, template-ID or iOS changes.
Keep Android's native Maps adapter and existing OSM implementation for runtime
1.2.2. Publish only @kitailo0427/sarke2, Android production/runtime 1.2.2.

Validation/publication results will be recorded after the checks complete.

Validation before publication: 40 tests passed across company actions/documents,
inspection picker/selector/checklist and existing Home risk/PPE flows. Release
checkout npm run lint passed (TypeScript, primitives and generated design tokens).


## Publication

- Production Android runtime 1.2.2, 2026-12-17T13:25:45.939Z.
- Update group: 21723d55-a68b-4556-9d78-ab12aa07a4dd.
- Android update: 01a2842e-2353-7e97-ba4e-dddd6f33a3c0.
- Source commit: 9abddf92; bundle entry-b2aa81f486a4558c926585a63c50676e.hbc.
- Expo production manifest HTTP 200 serves this exact update.
- Export audit: Android company route selected; seven Home images, nine
  inspection images and four Noto Georgian fonts bundled. No native Google
  Maps modules or Syncthing conflict files. Native configuration unchanged.
- Device QA in progress on attached HONOR MTN-NX1, Android 16.

## Device verification refinements

The first on-device check confirmed the new company page, horizontal action rail,
real reminder, recent records, full records expansion and company-prefilled
inspection picker. Bobcat's complete three-line title is visible. It also found:
- Scrolled content could draw under Android's system bars: the company scroll
  viewport now respects both insets, and hero navigation buttons have solid fills.
- Saved equipment checklist titles still ellipsized in SuccessListRow. Added an
  opt-in titleLines property, enabled only for Android generic/equipment inspection
  content. Act information labels/values also wrap fully. Other documents and iOS
  retain their layouts; no inspection state/signature/PDF data was changed.
The extra 29 existing document/equipment/row tests pass; full lint passes again.

Company map links now open at neighborhood scale (initialDelta 0.008); other map
entry points retain their existing zoom. Device checked light/dark themes, map
opening/pan, edit sheet open/close without saving, full document expansion,
existing equipment detail and company-prefilled template picker.


## Final published and device-verified release

- Published: 2026-12-17T13:36:11.874Z, Android production/runtime 1.2.2.
- Group: 1163fe2f-498d-4ad4-9a61-05aa92cfaf2a.
- Update: 01a28437-b062-73de-9694-26a784ee1127.
- Source: b5d03748; bundle entry-cda4a58a0702ae35f4496b0c5f8fd641.hbc.
- Production manifest returned HTTP 200 with this exact update ID; export audit
  confirmed final safe-area, neighborhood zoom and saved-checklist text fixes.
- Attached HONOR Android 16 downloaded the final update; after authorized ADB
  force-stop/cold-start, its new solid hero buttons and full checklist questions
  were visually confirmed. ADB restart permission succeeded on this turn.
- Verified both themes, horizontal seven-action rail, company context in the
  inspection picker, full Bobcat title, genuine reminder/overdue count, recent
  documents, full record expansion and completed equipment record navigation.
- Final on-device screenshots confirm full saved-act questions and full multiline
  address, street-level interactive map and zoom, and company scrolling beneath
  a clear system status bar. Report empty state is correct for this account.
- No FATAL EXCEPTION or ReactNativeJS errors in final process logs (PID 907).
- Restored the original light appearance. No records, signatures or PDFs were
  created/modified during QA. Risk/PPE creation paths were verified with mocked
  mutations in tests rather than creating live drafts.
- 69 targeted tests passed; final TypeScript/primitives/token lint passed.
- Screenshots and export/manifest diagnostics are local under
  `%LOCALAPPDATA%/SarkeDiagnostics/20261217`; not committed with account data.
