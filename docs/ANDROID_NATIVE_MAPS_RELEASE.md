# Android native Maps release 1.2.3

Status: EAS build 37240253-c180-4947-801c-aad203eb581a started for Android
1.2.3 (8), production. Google Maps key is stored as Sensitive in the project
production environment. SDK introspection verified one native manifest API_KEY
entry matching the supplied key (value was not printed).
Google Cloud Billing is not yet active/confirmed; user is setting it up.
Play service account setup is also pending. Do not submit until prerequisites
are verified. No Google Play release has been submitted.

## Scope

Based on the published crash hotfix, commit 60882d8b. Excludes all unpublished
Home/font/inspection artwork work. Android only, runtime 1.2.3; default/iOS
identity, runtime and configuration stay unchanged. The old 1.2.2 OTA remains
on production for old installations. EAS remote versionCode was 7 when checked;
production autoIncrement allocates the next value on build.

## Google Cloud key

Enable Maps SDK for Android (maps-android-backend.googleapis.com) and billing
on the selected project. Restrict the key to that SDK and Android applications.
Application restrictions, package ge.sarke2.app:

- Google Play app signing SHA-1: CA:2F:8E:1E:16:CD:91:00:AF:50:CB:02:B6:13:85:39:31:E8:84:FE
- Optional only for direct EAS APK testing, upload/build signing SHA-1: 92:93:0E:58:E4:40:6A:48:69:8B:D6:16:85:14:CD:1B:D3:41:42:C4

The Play certificate was read from both APK Signature Scheme V2 and V3 of the
Google Play-installed base.apk on the connected HONOR; both match. The EAS
certificate comes from eas credentials, production. If Play Console lists
additional rotated/legacy app-signing certificates, add those entries too.

User enabled Maps SDK for Android in My Maps Project (confirmed screenshot).
The key creation UI is being configured with the Google Play certificate above.
Billing activation still needs confirmation.

Store GOOGLE_MAPS_ANDROID_API_KEY as an EAS production environment variable
with Sensitive visibility. Do not commit its value. A Maps Android client key
is necessarily embedded in the APK; its Android/API restrictions are essential.

## Play submission

EAS currently has the upload keystore, but no Google service account assigned
for Play submissions. Provision a Google Play service account with access to
ge.sarke2.app and upload/assign its JSON in Expo Credentials; alternatively
upload the finished AAB manually in Play Console. Never print/commit the JSON
private key. The submit.production.android profile explicitly selects the
production track with releaseStatus completed. Google review/managed publishing
can still delay public availability.

## Validation / execution

- Tests validate missing/malformed-key rejection, actual SDK manifest injection,
  new Android runtime, unchanged iOS config and native Android Metro resolution.
- Validation completed: npm run lint and both Android Maps unit suites (11 tests).
- Validate the resolved native manifest includes com.google.android.geo.API_KEY
  without printing its value. Confirm the resulting AAB and signing metadata.
- Build with APP_ENV=production SARKE_PLATFORM=android, eas build --platform
  android --profile production.
- Submit the exact successful build ID, not --latest, using eas submit
  --platform android --profile production --id <verified-build-id>.
- Confirm the Play release state. Verify the Google Play-delivered version on
  device: Home cards, project hero/modal, address picker, map tiles and stability.

References: https://developers.google.com/maps/documentation/android-sdk/get-api-key
https://docs.expo.dev/submit/android/

## Superseded: cancelled 2026-12-17

User declined Google Cloud billing. EAS build 37240253-c180-4947-801c-aad203eb581a
was cancelled before completion. No Play submission was made. This native 1.2.3
configuration is archived, not the active release. Android now uses the OSM OTA
path on runtime 1.2.2; main configuration was restored accordingly. Remote EAS
versionCode 8 was allocated by the cancelled build and must not be assumed unused.
The Google key remains unused; no billing account was activated by this agent.