# Support release verification — 2026-12-21

## Released scope

Android customer support chat and a separate MFA-protected staff console at
https://hubble.ge/app/#/console-k7m4x9q2. The initial administrator enrolled their
own TOTP factor and confirmed successful access to the conversation screen.
Database verification confirmed one verified factor, active owner membership and
permanent entitlement. No real payment was initiated.

Web/backend code: `c6912b80`. Android initial code: `34f388c6`; attachment layout
follow-up: `76dfdbf9`. Backend migration: `20261221220000_support_console.sql`.
Updated functions: delete-account, create-activation-order, create-bog-order.

Final Android OTA: `01a2985a-df72-7e23-b25b-414ab1e2fd91`, group
`445f7fe6-aa13-49b1-82b6-d842db40a757`, production channel/runtime 1.2.2.
The live production manifest matched the verified 7,977,512-byte Hermes bundle.
iOS was not published. Previous support OTA:
`01a2984f-6550-7264-8e40-428c5c0dfd55`.

## Automated checks

- Android TypeScript, primitive and design-token checks passed, including after
  the attachment-layout follow-up. Targeted support, activation and account-erasure
  suites: 13 tests passed.
- Web unit suites, typecheck, production build and browser smoke passed in CI.
  GitHub runs 50787779830, 50787779712, 50787779682 and 50787779761 completed
  successfully for the released web commit.
- Export checks confirmed existing map, inspection/home assets, fonts, package
  gates, price, account-erasure recovery and session safeguards remain embedded.
  Support route, native binary upload, package exemption, lifetime label and
  exclusion of chat from persisted query cache were verified in the source map.

## Production integration checks

Disposable accounts exercised the actual Auth, SQL RPC, Storage and Realtime
services. The production web portal was tested in Chrome at desktop and 390px
width, including password login and the real MFA challenge UI.

- Customer-to-customer message/file access denied; self-granting staff or permanent
  access denied. Staff password alone cannot read support data.
- Verified MFA enables authorized staff access. Revocation and sign-out invalidate
  old staff JWT access to chat.
- Text retries are idempotent. Real-time delivery and read receipts work within the
  authorized conversation. Browser composer sends text and uploads a real file.
- Both parties upload/download attachments. Sent files cannot be overwritten or
  deleted through generic Storage policies.
- Both payment endpoints reject permanent accounts before creating a bank order.
- Customer erasure deletes the conversation, messages and all three test files,
  including operator uploads. The erased JWT cannot create another thread.
- No browser runtime errors or horizontal overflow in the tested narrow layout.
- Disposable test users and pending deletion markers were zero after cleanup.

## Physical Android checks

Honor MTN_NX1, installed Play Store application 1.2.2 (7), runtime 1.2.2.
The new Home chat button appeared beside the bell after the OTA was downloaded.
Opening the chat, keyboard entry, sending a test message, reopening history and
opening the system file picker were exercised on the attached phone.

A generated 69-byte TXT fixture was selected through the native picker and sent.
Database and Storage metadata confirmed ready=true and exactly 69 bytes, avoiding
the empty-Blob upload problem. Only the generated file was selected; no private
device file was uploaded. More → Plan displayed permanent full access without an
expiry countdown. No AndroidRuntime/ReactNativeJS errors appeared in the captured
test log window.

The first attachment-only bubble was too narrow and clipped the filename. The
follow-up gives attachment bubbles an explicit width and guards retry when no
thread exists. After the final OTA and restart, the complete fixture filename was
visible on the physical device (`phone-verified.png`), and message history remained
intact. The device screen timeout was restored to its recorded original value.

## Operational boundaries

This release provides live foreground chat, not background OS push notifications.
Files are private downloads up to 10 MiB; no malware scanning or active-document
preview is implemented. Inbox loads the latest 500 conversations and messages are
paged in batches of 60. Signed file links expire after 60 seconds. See
[SUPPORT_CONSOLE.md](SUPPORT_CONSOLE.md) for authorization, retention, deletion and
rollback details. Infrastructure administrators remain privileged.

Screenshots and detailed disposable-fixture evidence are stored locally in
`SarkeDiagnostics/20261221-support`; real-account screenshots are not committed.
