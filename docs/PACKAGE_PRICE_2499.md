# Package price — 24.99 GEL / 30 days

Effective for new purchases after deployment on 2026-12-21. One-time payment;
no saved-card charge or automatic renewal. Paid access remains unlimited.

- Canonical price: `ACTIVATION_PRICE_TETRI = 2499` in the pure
  `supabase/functions/_shared/activation-price.json` contract, exported by
  `activation.ts`. Web checkout reads the JSON; the Android release mirrors its
  label with a parity test because Metro excludes server folders.
  Bank amounts are 24.99 GEL (not 2499 GEL).
- `create-activation-order` requires `expected_amount_tetri=2499` before writing
  an order or contacting BOG. Cached/missing/old prices receive 409. Checkout
  explains that the page must be refreshed; it never silently changes consent.
- `activation_orders.amount_tetri` defaults to 2499. The bank total, basket unit
  price and API response derive from this stored snapshot. The purchase UUID is
  also the BOG idempotency key. Client amount/currency overrides are ignored.
- Legacy `create-bog-order` also requires current-price acknowledgement and
  uses the same price. Its existing callback remains available for old orders.
- Receipts compare bank/internal IDs, currency, requested and collected amounts
  to each order's original snapshot. Exact decimal-to-tetri parsing rejects
  sub-tetri values instead of rounding them into a successful payment.
- Existing 0.50 GEL orders and payment history are NOT rewritten. Their valid
  receipts can still settle at their original price. Existing paid expiry dates
  are unchanged. Successful renewals add 30 days; duplicate callbacks do not.
- Deploy the default-price migration and server functions, verify real BOG
  checkout without submitting card details, publish web, then Android OTA.

Validation: unit tests cover 2499 tetri, exact decimal conversion, incorrect
amount/currency/ownership, pending/failed/refunded states and older receipts.
Rollback-only SQL tests cover new and old orders, duplicate settlement, renewal,
refund replay, history amount and permissions. Live checks create an unpaid QA
order and inspect the actual bank checkout; no successful charge is simulated.

BOG contract: [order request](https://api.bog.ge/docs/en/payments/standard-process/create-order),
[payment details](https://api.bog.ge/docs/en/payments/standard-process/get-payment-details).
