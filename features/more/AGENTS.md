# More sections

## What this module does
Extracted existing More tab sections; Android uses activation/PlanCard, while
iOS retains SubscriptionSection and its previous read-only subscription UI.

## Public API
PaymentHistoryCard, SubscriptionSection, HubTile, getStyles.

## Gotchas
Profile/theme/language/terms/sign-out remain available without a package.
All other actions go through the activation guard in the route.

## Canonical helpers
Card, Badge, A11yText, usePdfUsage, formatShortDate, useSession.
