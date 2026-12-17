# Activation payment helpers

## What this module does
Shared BOG OAuth, receipt verification, service-role DB calls and response helpers.

## Public API
activation.ts: verifiedReceipt (pure, covered by root unit tests).
activationServer.ts: admin, authenticated, digest, bogToken, reconcile, json, cors.

## Gotchas
Never log tokens, card details or full receipts. Only server-verified matching
bank/internal IDs, amount and currency may reach the atomic settlement RPC.
Callers must authenticate users or use the webhook receipt verification path.

## Canonical helpers
settle_activation_order and redeem_checkout_handoff SQL RPCs.
