# Payments — Hubble Pro

Current package: **24.99 GEL for 30 calendar days**, unlimited paid access.
One-time BOG checkout; no automatic renewal or saved-card charge.
See [price contract and rollout](PACKAGE_PRICE_2499.md) and
[Android activation flow](PROFILE_ACTIVATION.md).

Android opens an authenticated web checkout using a short-lived, single-use
handoff. `/subscribe` displays the current amount and requires an explicit pay
action. `create-activation-order` authenticates the user, checks the acknowledged
integer-tetri price, stores the order and creates BOG checkout from that snapshot.
It returns only the trusted bank redirect, purchase ID and price.

`activation-callback` and authenticated `activation-status` fetch the bank receipt
server-side. `verifiedReceipt` validates ownership, currency and exact amounts
before invoking `settle_activation_order`. The atomic SQL RPC grants 30 days once,
extends paid expiry on renewal, handles full refunds once and records the
original amount in `payment_records`. Redirect parameters never grant access.

Historical 0.50 GEL orders retain their price. Legacy `create-bog-order` requires
current-price acknowledgement; its callback is preserved for already-created
orders. New web/Android checkout uses the activation endpoints. Never rewrite
historical amounts or existing paid expiry dates.

`increment_pdf_count` checks paid entitlement without a quantity cap; the count
is statistical. Database enum `free` means inactive for compatibility, not a free
product. Clients cannot change subscription fields or settle orders directly.

BOG credentials live only in Supabase secrets. Never log tokens, card data or
full receipts. Deploy changed Edge Functions explicitly (CI publishes web only).
Apply targeted SQL migrations after rollback-only regression tests; never push
an unrelated migration backlog. A real unpaid bank checkout verifies the amount;
a successful real charge requires a separately authorized manual payment.
