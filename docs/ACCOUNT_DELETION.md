# Complete account deletion

The profile delete action erases the authenticated caller. No client-supplied
target user ID is accepted. There is no deleted-user archive or soft-deleted profile.

## Server sequence

1. `prepare_account_deletion` locks the Auth user, records an in-progress marker,
   follows cascading public-table foreign keys, and snapshots Storage objects.
   Objects owned by the caller are included, as are ownerless files whose paths
   contain owned record IDs and remote-signature tokens. Arbitrary user-entered
   URLs cannot authorize deleting another account's files. Remote signing requests
   are removed after their files enter the manifest, invalidating their links.
2. `delete-account` removes files through the **Storage API**, 100 at a time.
   Database-only removal of Storage metadata is not used. Each acknowledgement
   verifies that the objects are gone. Errors preserve the manifest for retry;
   the endpoint returns 503, not a false success. Press Delete again to resume.
3. `finish_account_deletion` refuses to proceed if owned/manifest files remain,
   clears non-cascading Auth flow/SCIM/refresh/audit records, and hard-deletes
   `auth.users` in a transaction. Public profiles, owned companies, documents,
   payment history, activation orders, handoffs, Auth sessions/identities and the
   temporary deletion manifest cascade. `risk_assessments.user_id` now cascades.

All erasure RPCs and manifest tables are service-role only. Restrictive policies
on public tables and Storage block deleting/deleted accounts, including their
still-unexpired JWTs. Owner-write triggers block service-role callbacks during
deletion. Storage write locks serialize uploads with deletion, including anonymous
remote signing. Future user-owned tables must have cascading FKs, an appropriate
ownership/write guard and the account-live policy; future file layouts must be
covered by deletion fixtures.

## Anonymous deletion total

From migration 20261222010000, an AFTER DELETE trigger on auth.users increments a
single private aggregate row. It stores only the total and the tracking start
timestamp, with no account identifier or per-deletion record. It participates in
the erasure transaction: failed/rolled-back deletion and retry cannot double-count.
Anonymous Auth sessions are excluded. Disposable live QA must use trusted
`app_metadata.internal_test_account=true` when creating the fixture; customer
`user_metadata` cannot suppress counting. Transaction-only QA always rolls back.
The owner/MFA overview exposes the total and explicit start date. Historical
deletions before deployment cannot be reconstructed and are not represented as zero.

## Anonymous financial sums

Migration 20261222020000 adds a BEFORE DELETE Auth trigger, in the same hard-erasure
transaction. It aggregates the user's verified purchases into private daily GEL
gross/refund totals and counts. It retains no user ID, payment ID, bank order ID,
email, receipt, or exact transaction timestamp. Individual payment/order rows and
staff-change audit rows still cascade. Repeated deletion does not add the sums twice.
Rolled-back erasure rolls back these aggregates too. Historical payment data erased
before this feature cannot be reconstructed. Once identifiers are erased, later
bank adjustments cannot be matched to that former account automatically.

## Device cleanup


After server success Android clears the local session (including SecureStore
chunks), calendar tokens, notifications, persisted drafts/preferences/calendar,
query cache, and app-managed media/PDF/signature directories. Expo update/runtime
files are preserved. A non-identifying cleanup marker survives a local failure
and retries on next launch before restoring an old account. Other offline devices
and externally saved/shared copies cannot be remotely wiped by this action.

The web deletion page signs out locally and removes dashboard storage keys.

## Explicit boundaries

This erases the live application database and managed files. It cannot retroactively
erase recipients' downloads/SMS, bank transaction records, or provider-managed
backups/access logs. Their actual retention is independent and must be accurately
described in privacy policy; no promise of instantaneous removal from backups.
The 266 previously observed unmatched-owner objects are **not** bulk-deleted: they
require a separate ownership investigation. This change only erases a requesting
account's proven data scope.

## Verification

`supabase/tests/account_deletion.sql` runs inside a rolled-back transaction with
synthetic users, completed inspections, child photos, cross-project risk rows,
payments, ownerless files and remote signatures. It checks retry, failed cleanup,
late uploads, old JWTs, RPC permissions and preservation of another user.
`accountErasure.test.ts` covers multi-page Storage removal, failures and deadlines;
`deletedAccountStorage.test.ts` covers local erasure and interrupted cleanup.
Live QA uses disposable accounts and actual Storage API files, never real users.

### 2026-12-21 production verification
Published server endpoint erased a disposable account with 112 real Storage API files across all eight buckets. Every file download failed afterwards; another account and its file deliberately referenced in the deleted profile survived. Profile, company, inspection, risk, payment/order/handoff rows and deletion manifests were absent. Old JWT writes and login failed; the same email could register with a new ID. All temporary fixtures were then removed. No real user account was deleted.
