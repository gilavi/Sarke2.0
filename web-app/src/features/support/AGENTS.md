# Support console

## What this module does
Private staff inbox at /console-k7m4x9q2. The URL is not an authorization boundary.

## Public API
SupportConsole (lazy route), supportApi(client) for server-authorized chat calls.

## Internal files
ConsoleGate owns isolated sessionStorage auth, TOTP enrollment/challenge and role checks.
ConsoleInbox owns the inbox; Conversation owns messages and attachments.

## Gotchas
Every staff read/write requires live membership + AAL2 + a non-revoked Auth session in SQL.
Never use user_metadata as authority, never put service keys in the browser.
Do not render message HTML or preview active document content. Attachments are private
downloads, 10 MiB, signed for 60 seconds. Read receipt advances only to loaded messages.
Chat does not require a paid package. Account erasure includes both parties' files.
No admin account/password editing endpoints are exposed by this first console release.

## Canonical helpers
Supabase Auth MFA, React Query, supportApi, existing web notifications (sonner).
