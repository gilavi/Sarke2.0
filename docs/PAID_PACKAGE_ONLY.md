# Paid package only — 2026-12-21

The package remains 24.99 GEL for 30 calendar days. Active means an active status
and a strictly future expiry; null/invalid/elapsed expiry never grants access.

- Android keeps its existing Home/More/profile access policy. An active package
  has no PDF quantity cap, including after the old 30/1000 boundaries.
- The shared increment_pdf_count RPC verifies the caller and the current paid
  entitlement under a row lock. Inactive accounts are denied even at zero usage.
  Its historical JSON fields remain compatible; limit is null. Count is only a
  statistic, saturating at the integer maximum without denying generation.
- No users, existing PDFs, payment records or paid expiry dates are removed or
  rewritten. The legacy database enum value free means inactive; renaming it
  would break installed clients, so it is not a public product name.
- Mobile locales and the live CMS overlay use activation messages. Android PDF
  denial opens the same activation checkout as Home. No usage meters remain.
- Website marketing, account cards and activation modal show one paid package;
  quota counters and free-plan promises are removed. Support AI product copy
  also uses the current 24.99 GEL / 30-day package.
- Migration changes the shared server entitlement check (including old clients).
  Only Android receives an OTA; no iOS binary/update is published.

Validation: SQL transaction covers inactive zero use, missing/elapsed expiry,
foreign/anonymous callers, paid counts 30/1000/1000000 and integer saturation.
Unit and browser checks cover activation copy, no quotas and paid/unpaid states.
Payment amounts, settlement idempotency, refunds and stored documents are unchanged.

Browser validation also exposed native animation wrapper errors on web Account.
Its activation button and static payment-history panel now use DOM components;
the shared mobile primitives and Android OTA are unaffected by this web-only fix.
