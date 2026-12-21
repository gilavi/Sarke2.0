# Administrative account maintenance — 2026-12-21

Owner user details now support confirmed edits of first name, last name and login
email, plus recovery email requests. The principal owner is excluded server-side
and in the UI. No direct password, role or entitlement editing is provided.

Validation completed before publication:
- 13 unit/component tests: owner guard, whitelisted attributes, confirmed edits,
  cancellation, stale/forbidden preparation, recovery destination, provider failure,
  owner UI protection and existing permanent-grant controls.
- SQL transaction tests: customer/operator/AAL1/revoked-session denial, owner target
  denial, stale email, operation serialization/cooldown, atomic Auth/public profile
  mirroring, no metadata privilege escalation, erasure including action records.
- Live deployed Edge Function rejects anonymous/customer and verified MFA operator
  calls. No real customer edit or recovery email was issued during QA.
- Disposable real Auth accounts: name/email update mirrors public.users; unrelated
  metadata survives; duplicate email rejects both email and name changes atomically.
- Generated recovery link (no SMTP delivery) establishes a real recovery session in
  Chrome, clears URL tokens, rejects mismatched passwords, saves new password,
  accepts new login and rejects old password. Existing browser auth storage is intact.
  Missing/expired link path does not expose the password form. Fixtures erased.
- Chrome with intercepted fixture backend: edit/recovery confirmations, new email
  propagation, cancellation, mobile dialog fit, retained support and grant controls.
  Fixture overview numbers are not production statistics.
- Typecheck and production Vite build pass. Recovery is a separate HTML entry.

Deployment requires migration 20261222001000, function admin-account (JWT verification
inside caller-scoped RPC), web build and exact recovery redirect allow-list entry.
Existing redirects and SMTP configuration are preserved. Custom SMTP is configured;
mailbox delivery is not asserted by tests. Provider failures are surfaced to the owner.
Changes of login email are immediate administrative changes, not a customer email
verification flow; the confirmation reminds the owner to verify address ownership.
