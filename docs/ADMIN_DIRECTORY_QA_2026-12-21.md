# Owner administration — acceptance checks

Scope: overview counts, searchable/paginated user directory, package/expiry details
and confirmed permanent app-access grants. Existing support remains in the same
MFA-gated console. No new Android binary or OTA is needed.

## Backend

Migration `20261221233000_admin_directory.sql` was applied alone, after rollback
testing, with its complete SQL saved in Supabase migration history. No pending
unrelated migrations were pushed. Tests in `supabase/tests/admin_directory.sql`
run under a rollback/savepoint harness and use synthetic claims only within that
transaction. They cover:

- Anonymous/customer/operator denial, including an MFA-verified operator.
- Owner AAL1 denial; owner AAL2 plus live session permits the admin RPCs.
- Total = active + inactive; time-expired subscriptions are inactive immediately.
- Case-insensitive literal search, filters, bounded pagination and invalid inputs.
- Idempotent permanent grant sets the installed-app-compatible entitlement without
  adding any staff membership or payment order.
- Accounts in erasure cannot be listed or granted access; final erasure cascades
  the provenance record. The record has an ID compatible with the generic snapshotter.
- Revoked Auth session cannot read the directory or grant access.

Live PostgREST tests used a disposable customer upgraded to a real TOTP-verified
operator: all four admin/private RPCs were denied for anonymous, customer and MFA
operator contexts. Rejected grants left entitlement and provenance unchanged. The
fixture was erased through the existing complete account-deletion workflow.
No real customer was granted access as a test.

At deployment the actual database contained 40 current registered accounts:
1 active (the existing permanent owner), 39 inactive, 1 permanent. These are a
timestamped observation, not hard-coded UI values.

## UI

Targeted component/API suites: 9 tests passed. They cover operator-only navigation,
inactive filter navigation, cancel without mutation, exact selected UUID on grant,
query refresh and server rejection without a false success message.

Chrome browser checks exercised the actual console at desktop and 390px width
with an intercepted fixture backend. This verifies presentation/control wiring,
not real owner authentication. Checks passed for count display, confirmation,
cancel, exact target, refreshed package, mobile overflow, support navigation,
operator navigation and absence of browser runtime errors. The real owner already
enrolled MFA in the previous support release; no secret or factor was read here.

The narrow table scrolls within its container. A hidden absolute table heading
initially caused page overflow; the final version uses a visible column heading.

## Operational notes

Only the owner can grant permanent access. The action is one-way in this release;
there is no revoke/edit-password/edit-role control. A grant does not charge or
refund a bank transaction. An existing Android installation refreshes its package
when returning to the foreground with connectivity. Dates use Asia/Tbilisi; the
exact expiry timestamp is authoritative. Overview/directory refresh every 30s.

Detailed local evidence is in `SarkeDiagnostics/20261221-admin` (SQL harness,
live API evidence, fixture browser screenshots and build log).
