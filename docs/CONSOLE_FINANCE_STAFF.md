# Finance and staff administration

The existing console exposes Finance and Administration to active owner/admin
members only. Every RPC checks MFA AAL2 and a live Auth session. Operators retain
support-only access. The URL is not a security boundary.

## Finance

`admin_finance` returns safe paginated purchase fields and GEL totals for all retained
history, the current Tbilisi calendar month, and an inclusive selected date range.
Amounts come from canonical granted activation orders, or legacy successful payment
records without a canonical order. Status callbacks are not separate purchases.
Canonical full refunds and known legacy partial refund amounts subtract from the
original purchase period. Unknown amounts/currencies/refunds are flagged and the
affected net total is null, never a guessed value. No multiplication by current price.
Amounts use integer tetri. Revenue is before bank fees, not bank-settlement profit.
Free lifetime grants, pending and failed purchases are excluded.

Only refund information already verified and persisted by the existing payment
integration is available; this page does not reconcile the bank account or initiate
refunds. Canonical activation currently records full refund status, while legacy
receipts may also contain partial refund amounts. Reconciliation improvements must
extend the receipt integration separately without guessing missing financial data.

`finance_payment_rows` and `finance_deleted_daily` have no browser access. Account
erasure aggregates only daily financial totals before FK cascades erase every
individual purchase. Data erased before deployment cannot be recovered; adjustments
after erasure cannot be linked back after the bank identifiers are removed.

## Staff

`admin_staff_list` exposes names/email, role, active state, optimistic version and a
boolean TOTP-enrolled indicator, never MFA secrets. `admin_staff_set` requires an
existing confirmed-email account and explicit admin/operator/revoke choice. It
serializes membership changes, locks the actor, rejects stale versions, protects
the principal owner (including inactive membership), and disallows self changes.
The owner role cannot be assigned through this RPC. All grants require confirmation
in the UI. Revocation affects server authorization immediately; the UI rechecks on
its existing 30-second cycle and clears cached data on role change.

Staff rights and application subscriptions are independent. Existing lifetime grants
remain available on the Users page. Role audit contains only UUID references and
role/status transitions and cascades when either related account is erased.

## Verification

`supabase/tests/console_finance_staff.sql` runs in a rolled-back transaction and
checks historical prices, callbacks, failed/pending exclusions, refunds, Tbilisi
date boundaries, pagination, incomplete data, account erasure/retry, owner/self
protection, stale writes, entitlement separation, MFA, role and session revocation.
Also run `supabase/tests/account_deletion.sql`, web typecheck/build, and browser
fixtures for confirmation, denied requests, mobile layout and operator navigation.
