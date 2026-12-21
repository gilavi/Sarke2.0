# Android Home

## What this module does
Android-only Home selected by `app/(tabs)/home.android.tsx`. The existing base
`home.tsx` retains iOS/web behavior. Supplied final ZIP's 512px PNGs live under
`assets/images/home-actions`. Latest video order supersedes filename numbering:
report, risk, toolbox, checklist / PPE, incident, organizational documentation.

## Public API
- `AndroidHomeScreen`: company rail, seven action tiles, pending sync, completed
  activity, report carousel, tips and certificate warnings.
- `HomeProjectActionScreen`: project selection for risk/PPE/organizational docs
  (`/home-action?kind=risk|ppe|docs`). Orders always receive a projectId.

## Internal files
- `homeActions.ts`: ordered labels, images and routes.
- `HomeActionGrid.tsx`: centered 4+3 tiles; three columns below 380px or with
  larger fonts, two above 1.35 font scale. Whole-word single-line labels never
  hyphenate. Home focus restarts a 500 ms staggered icon-only spring entrance.
- `homeTheme.ts` / `HomeThemeProvider.tsx`: scoped Noto Georgian 400/600/700/800
  and supplied five-color palette. `homeFonts.ts` registers bundled TTFs in
  the existing Android root font loader; shared iOS/system theme is untouched.
- `HomeProjects.tsx`: actual counts, project creation and existing map modal.
- `HomeActivity.tsx` / `recentActivity.ts`: three newest completed records across
  five global feeds; drafts remain accessible from More → Drafts.
- `HomeTip.tsx`: three daily tips with working Next control and indicators.

## Gotchas
- No standalone inspection/briefing widgets or resume-draft card on Android.
- Bell opens the existing calendar; dot reflects actual due/overdue work.
- Skip entrance animation for reduced motion or screen readers; cancel on blur.
- Company counts use project stats, never the capped recent-record feed.
- Keep loading, offline, error and confirmed-empty states distinct.
- No draft is created merely by opening Home or its project picker.
- Bottom content reserves tab-bar space. Project cards use the optional pin
  marker and avatar palette; other callers keep their existing appearance.

## Canonical helpers
`useListLoadState`, `listsLoadState`, `A11yText`, `PressBounce`, `IconButton`,
`RefreshControl`, `ProjectCardMap`, `ProjectPickerSheet`, `ProjectMapModal`,
`ReportCardRail`, `routeForInspection`, `formatShortDateTime`,
`useCreateRiskAssessment`, `saveRecordThroughOutbox`.

SupportButton sits beside the bell and outside ActivationBoundary so unpaid users can contact support. Badge reflects unread staff replies.
