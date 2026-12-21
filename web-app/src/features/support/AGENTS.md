# Support console

## What this module does
Private staff inbox at /console-k7m4x9q2. The URL is not an authorization boundary.

## Public API
SupportConsole (lazy route), supportApi(client) for server-authorized chat calls.

## Internal files
ConsoleGate owns isolated sessionStorage auth, TOTP enrollment/challenge and role checks.
ConsoleInbox owns the inbox; Conversation owns messages and attachments.
ConsoleShell owns navigation. AdminPanel/adminApi provide owner-only overview,
paginated customer search, package details and confirmed permanent access grants.

## Gotchas
Every staff read/write requires live membership + AAL2 + a non-revoked Auth session in SQL.
Never use user_metadata as authority, never put service keys in the browser.
Do not render message HTML or preview active document content. Attachments are private
downloads, 10 MiB, signed for 60 seconds. Read receipt advances only to loaded messages.
Chat does not require a paid package. Account erasure includes both parties' files.
Admin RPCs additionally require console_is_owner(); operators cannot call them.
Never expose the private admin_directory_rows projection to authenticated callers.
Grants only set subscription_lifetime; they do not grant staff roles or create payments.
UserAccountActions edits names/email through admin-account, after confirmation.
Password recovery sends to the database's current email; never expose passwords or reset links.
Owner accounts cannot be edited or sent recovery mail through these controls.
No direct password editing, role editing or package-revocation UI is exposed.

## Canonical helpers
Supabase Auth MFA, React Query, supportApi, existing web notifications (sonner).
