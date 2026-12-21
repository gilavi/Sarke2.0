# Android profile activation — 2026-12-17

> 2026-12-21: paid-only packages; no PDF quantity cap. Inactive/expired packages require activation. See PAID_PACKAGE_ONLY.md.

Package: **24.99 GEL, 30 calendar days, one-time payment**. There is no automatic
renewal or saved-card charge. Renewals extend an existing active expiry by 30 days.

## User flow

- Inactive Android accounts can scroll Home, open More, edit their profile or
  password, change theme/language, read terms and sign out. Account deletion in
  Profile remains accessible. Other actions show a branded, dismissible modal.
- Home's touch boundary differentiates taps from scrolls. Root/tab screenLayout
  boundaries prevent protected children from mounting through direct deep links.
- More → Plan shows server expiry, 30-day duration and remaining days (ceiling,
  never negative). Expiry is reevaluated every 10 seconds and on app foreground.
- Activation opens `https://hubble.ge/app/#/subscribe` using a 256-bit, single-use,
  two-minute code. Only its SHA-256 digest is stored. The web exchange uses a
  server-generated one-time magic-link token; no email is sent. Access/refresh
  tokens never enter URLs. Existing unsafe `at`/`rt` URLs are scrubbed/rejected.
- The web page displays the authenticated email and 24.99 GEL/30-day terms before
  the bank redirect. Both bank return URLs carry the internal purchase ID.
- First-visit website onboarding is suppressed on checkout/result routes, without
  marking the tour completed for normal dashboard visits.
- Both web result pages verify via `activation-status`; `success` in a URL does
  not grant access. Mobile returns to `sarke2://payment/success|fail?order=...`
  and independently rechecks the server before refreshing the entitlement.
- Failed/unconfirmed attempts show the requested Georgian retry message. Web
  also offers rechecking before paying again if funds were already debited.

## Backend

Migration `20261217193000_profile_activation.sql` adds `activation_orders` and
`checkout_handoffs`, own-order SELECT RLS, service-only atomic settlement and
handoff consumption RPCs, and a trigger preventing direct client entitlement
edits. Profile editing and existing security-definer PDF/cancel RPCs still work.

New functions: `checkout-session`, `redeem-checkout-session`,
`create-activation-order`, `activation-status`, `activation-callback`.
JWT verification is performed by `auth.getUser` within user endpoints. Redemption
requires the single-use code; callbacks fetch a fresh receipt from BOG.

The server fixes the price at 50 tetri, currency GEL and duration at 30 days.
Receipt bank ID, internal purchase reference, requested/captured amount and
currency must match. Per-order and per-user row locks make grants idempotent
and simultaneous renewals safe. Full refunds remove that purchase's 30 days
once; partial refunds do not automatically revoke a complete month.

The legacy `create-bog-order`/`bog-payment-callback` endpoints are retained for
older clients/in-flight purchases; new checkout never calls them. The shared PDF RPC now requires an active package and has no quantity cap. This is an Android
UI access gate, not a replacement for the existing per-user data RLS or a remote
lock on older app versions. No native module/config or iOS publication changes.

## Validation and deployment

1. Root lint; policy/receipt/route-mount/scroll tests.
2. Web typecheck, checkout/result tests, full web tests, build and browser smoke.
3. SQL transactional tests cover pending, bad amount, 30 days, repeated callbacks,
   renewals, full refunds/replay, handoff expiry/reuse, RLS and self-upgrade denial.
4. Live QA uses a temporary account: same-user handoff, replay denial, unauthorized
   request denial, real bank order creation without supplying card details,
   pending status and cleanup. **No real successful charge is simulated or claimed.**
5. Publish web checkout and verify its deployed assets before shipping Android OTA.
   Keep the previous Android update available as rollback; never remove paid data.

Bank reference: https://api.bog.ge/docs/en/payments/standard-process/get-payment-details
Google Play external payment link compliance remains the previously discussed
distribution risk; the implementation does not claim an exception applies.

Deployment runner: Ubuntu 24.04 is pinned in deploy-web-app.yml. The previous
ubuntu-latest runner selected 26.04, unsupported by the locked Playwright release.
All 612 web unit tests passed in CI before this infrastructure failure; browser
installation and smoke tests remain required before publication.

The root Test workflow's E2E job is pinned to Ubuntu 24.04 for the same verified
Playwright installation failure. Its lint, unit and integration jobs passed.
The web deployment, all 612 web tests and production browser smoke passed; a live
checkout on hubble.ge confirmed same-user handoff and the actual BOG redirect.
