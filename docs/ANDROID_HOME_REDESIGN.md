# Android Home redesign — 2026-12-17

## Inspection photo follow-up

Seven named photos are mapped in `components/inspectionArtwork.android.ts`;
the source manifest is `assets/images/inspection-actions/AGENTS.md`. Large loader
uses its template ID, preserving the small bobcat's image. Original JPEG bytes
match the supplied files. Base/iOS artwork and all form behavior are unchanged.
Preview: `http://127.0.0.1:4179/?light&view=inspections` (14 template cards,
including both loader variants). Both themes were checked against all seven
exact image sources; image loading/selection and lint passed. Android export
includes all seven JPEGs at `%TEMP%\sarke-inspection-artwork-20261217` and
supersedes the video-only export below. No update was published.

Android uses `app/(tabs)/home.android.tsx`; iOS keeps the base `home.tsx`.
No native dependency or runtime-version change is required. Prepared locally;
not yet published to Expo.

## Layout and navigation
Latest reference: `Hubble-video-warwerebit.mp4` (24 seconds, 1080×1920).
Its ordering supersedes the earlier numbered-file order. Final supplied ZIP's
512px PNGs are copied unchanged to `assets/images/home-actions`, displayed at
46×46 with 14px corners:

1. რეპორტი → existing report flow.
2. რისკების შეფასება → company picker → risk draft/editor.
3. ინსტრუქტაჟები → existing briefing flow.
4. შემოწმების აქტები → existing inspection flow.
5. იდს განსაზღვრა → company picker → PPE draft/editor.
6. ინციდენტის აღრიცხვა / მოკვლევა → existing incident flow.
7. ორგანიზაციული დოკუმენტაცია → company picker → existing orders flow.

The centered 4+3 grid switches to three columns below 380px or above 1.1 font
scale, two above 1.35. Each whole word has its own single line; slash stays
with the preceding word. Long words fit Noto's advances and native font fitting.
Each Home focus restarts a 500ms staggered icon-only spring. Cards/labels stay
put. Reduced motion and screen readers show icons immediately; blur cancels.

The scoped Home theme uses lime `#E6F25A`, black `#17181A`, light `#FAFAF7`,
dark `#111214`, orange `#E2622F`. Noto Sans Georgian 400/600/700/800 static
TTFs load through existing expo-font on Android. A11yText selects the actual
face without synthetic bold; system-font screens and explicit overrides remain
unchanged. Android tab labels use Noto too. Font source/OFL are in assets/fonts.

Both themes include company cards with real completed counts/maps, a dark
recent-activity panel, completed report carousel and cycling daily-tip card.
The existing gray map wash is translucent on Android (the web-only blend mode
cannot desaturate an opaque native overlay). Flexible cards stretch their mask;
iOS snapshot behavior is unchanged. New Home opts into the pin marker and
avatar palette; other callers retain defaults. Bottom content reserves tab space.
The bell opens the existing calendar; its dot reflects due/overdue work.
Standalone inspection/briefing widgets and the resume-draft card are absent.
Records are not deleted; History and More → Drafts remain available.

Recent activity merges the existing five completed feeds, using update dates
when available. Risk/PPE records remain in their existing per-project register.
`useCreateRiskAssessment` shares the outbox/cache path with project detail,
guards duplicate taps and signed-out writes, and leaves failures retryable.

## Existing photo-picker integration
The pre-existing Android picker changes had two unwired required props. The
route now supplies `systemPickerOnly` and `onOpenSystemPicker` and skips full
library permission/access on Android. iOS permission behavior stays unchanged.

## Verification and release
Validation on 2026-12-17:

- `npm run lint` passed (TypeScript, primitive checks, token freshness).
- 26 focused tests passed: Home activity/project entry/creation, theme default
  and static-font isolation. Earlier redesign validation covered 108 tests.
- Android-only export includes the seven final icons and four Noto faces.
- Browser checks cover unclipped words at 320/360/390/430px, seven destinations,
  tip cycling, map demo open/close, icon stagger/reduced motion and both themes.
  No JavaScript errors; every icon loads. Actual native behavior needs device QA.

Browser fixtures use actual Home components with sample data and native-service
stubs and a browser spring adapter. Review at `http://127.0.0.1:4179/?light`
(or `?dark`) with width selector and animation replay. Native maps, navigation
and final motion still need device review. Scripts/results: `%TEMP%\sarke-home-review`.
Nothing has been published by this change.

An unrelated Syncthing route copy was preserved intact outside app/ at
`%LOCALAPPDATA%\SarkeReviewBackups\20261217\photo-picker.sync-conflict-20261217-133457-MQXG3DX.tsx`.
This keeps the duplicate from becoming an Expo route. The actual photo-picker
was not changed in this follow-up; other conflict files remain untouched.

Use the existing `update:android` script for publishing runtime 1.2.2. Export
a fresh bundle; do not reuse the earlier auth-pause export or set
`EXPO_PUBLIC_ANDROID_AUTH_PAUSED_UNTIL` for this update.
Use `expo export --platform android --clear` after removing that variable:
Metro's cached transform can otherwise retain the previous inlined deadline.

Video revision export: `%TEMP%\sarke-home-video-20261217`. Earlier
`sarke-home-android-*` exports predate the new fonts/colors/icons and must not
be used for this revision. No EAS update/build/submit has been requested.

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