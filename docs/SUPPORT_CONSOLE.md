# Support chat and administrative console

First release: Android customer chat and a separate staff web console at
`https://hubble.ge/app/#/console-k7m4x9q2`. The URL is intentionally unlisted,
but knowing it grants no rights. No change to the iOS release channel.

## Access and principal administrator

`support_staff` is server-managed; profiles and user_metadata cannot grant roles.
The owner is bootstrapped by verified Auth UUID, with email confirmation checked
in the deployment transaction. There is a single owner. Operators cannot change
the owner, staff membership, user passwords, account status or subscriptions.
This initial portal exposes chat operations, not account-management endpoints.
Infrastructure administrators/service-role credentials remain privileged and must
be protected independently; this is not a promise of absolute invulnerability.

Staff data requires all of: live account, active staff membership, verified `aal2`
JWT and a still-present Auth session. UI checks supplement, never replace, SQL
checks. Console uses isolated sessionStorage, requires TOTP enrollment/verification,
and signs out after 15 minutes without input. Membership is rechecked every 30s.
Signing out invalidates chat access for the old staff JWT through the Auth-session
check. Chat caches stay in memory and are destroyed on console exit; mobile chat
queries are excluded from the persisted React Query cache.

The principal has `users.subscription_lifetime=true` (server-only write), with a
far-future compatibility expiry for installed clients. A trigger keeps the active
status/expiry stable; UI says permanent full access. Payment order creation rejects
lifetime accounts. Owner account erasure requires their own MFA-verified session;
no target ID from a request body can delete another account.

## Conversations and files

One conversation per customer. Customers can contact support without a paid
package. Home's visible chat button sits beside the bell, outside the package
boundary. Messages have server-derived sender identities, immutable content and
client submission UUIDs for idempotent retries. Uncertain sends retain the draft
for retry; leaving the screen can discard an unsent draft. There is no offline
outbox for chat. Real-time INSERT/UPDATE notifications are RLS-filtered, with
foreground polling fallback. Read receipts advance only to messages loaded by
the client. No background OS push or online/typing claim in this release.

Inbox: latest 500 conversations, name search, open/resolved filters, self assignment,
read indicators and paged message history (60 per page). Console is responsive.
New messages reopen resolved conversations. Files up to 10 MiB: JPEG/PNG/WebP,
PDF/TXT/MP4/DOCX/XLSX. Extension/MIME/size are checked at registration, bucket and
message finalization. File contents are untrusted; there is no malware scanner.
Files are downloads, not inline active-document previews. Signed links last 60s;
already-issued links can work until expiry after a role is revoked.

`support-files` is private. Restrictive policies prevent existing broad Storage
policies from bypassing conversation authorization. Only the uploader can change
an unfinished upload; sent attachments are immutable. Native uploads use
`storageApi.uploadFromUri`, avoiding Hermes's zero-byte Blob issue.

Rate bounds: 30 messages/minute and 30 attachment registrations/hour per sender.
Pending files remain tied to the conversation and are included in account erasure.
Do not delete pending DB metadata before its Storage object has been removed.

## Deletion and verification

Customer erasure removes the whole conversation, both parties' messages and all
attachments, including files uploaded by an operator. The account-deletion manifest
trigger snapshots operator files before deleting DB rows; upload locks prevent
attachments arriving after that snapshot. Deleting an operator removes their own
messages/files and nulls thread assignment. No separate chat archive exists.

Migration `20261221220000_support_console.sql` adds staff, threads, messages,
attachments, RLS/RPCs, private bucket, lifetime entitlement, deletion integration
and Realtime publication. `supabase/tests/support_console.sql` is transaction-only
and uses disposable fixtures; do not run it outside a rollback/savepoint harness.
Deployment tests and actual API/Storage/Realtime/browser evidence are recorded in
the dated support QA report. No real customer data is sent as test content.

Rollback: publish the preceding Android OTA/web commit to remove UI entry points.
Keep additive backend schema until all new clients are retired. Do not remove
the deletion manifest integration while support files exist.
