# Activation payment helpers

## What this module does
Shared BOG OAuth, receipt verification, service-role DB calls and response helpers.

## Public API
activation.ts: current price constants, moneyToTetri and verifiedReceipt (pure, covered by root unit tests).
New checkout must provide expected_amount_tetri=2499; bank totals come from the stored order snapshot. Never rewrite older order amounts.
activationServer.ts: admin, authenticated, digest, bogToken, reconcile, json, cors.

## Gotchas
Never log tokens, card details or full receipts. Only server-verified matching
bank/internal IDs, amount and currency may reach the atomic settlement RPC.
Callers must authenticate users or use the webhook receipt verification path.

## Canonical helpers
settle_activation_order and redeem_checkout_handoff SQL RPCs.
