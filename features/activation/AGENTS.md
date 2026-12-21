# Profile activation

## What this module does
Android-only package gate, branded modal, safe web checkout handoff and verified
payment return. A package is active only with status=active and a future expiry.

## Public API
ActivationProvider, useActivation, ActivationRoute, ActivationBoundary, PlanCard.

## Internal files
policy.ts contains pure expiry and route decisions. PaymentReturn verifies the
order using the server, never a success deep link. Checkout uses a two-minute,
single-use code, not access/refresh tokens in the URL.

## Gotchas
Keep Home scrollable and More/profile/password/terms/auth accessible. Gate route
children before mounting, including deep links. No-op on iOS. Do not deploy the
Android gate before the DB, functions and hubble.ge/app checkout are verified.
No automatic renewal. Network errors never grant access.
The displayed price is mirrored in policy.ts and parity-tested with the server
offer. Metro deliberately excludes supabase/; never import server files here.

## Canonical helpers
usePdfUsage, useSession, supabase, HomeThemeProvider, Button, IconButton, A11yText.
