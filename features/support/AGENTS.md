# Customer support

## What this module does
Android support conversation, attachments and unread indicator. Always accessible
to signed-in users, including inactive packages. Staff reply through the web console.

## Public API
SupportScreen, SupportButton, useSupportThread.

## Internal files
supportApi mirrors the web API contract; useSupportThread handles user-scoped
React Query and Realtime; SupportComposer uses native binary upload.

## Gotchas
No message HTML, public attachment URLs, service credentials or persisted chat cache.
One immutable message UUID per submission; retry must not create duplicate messages.
Backend owns access control, MFA for staff, rate limits and account-deletion cleanup.
Private file links expire after 60 seconds. Files are downloads, not trusted executable previews.

## Canonical helpers
ScreenHeader, HomeThemeProvider, A11yText, IconButton, Button,
KeyboardAvoidingView from keyboard-controller, useListLoadState, storageApi.uploadFromUri.
