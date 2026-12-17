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

