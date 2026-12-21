# Anonymous deletion total

The owner overview includes completed account deletions since the explicit tracking
start. There is no historical backfill: earlier account identities and audit rows
were erased. The aggregate row has three fields only: singleton, count, start date.

An Auth hard-delete increments the total in the same transaction. Failed preparation,
rolled-back deletion and repeat completion do not count. Concurrent updates use an
atomic increment. Anonymous Auth sessions and server-marked disposable QA identities
are excluded; customer user_metadata cannot mark an account as internal QA.
No deleted-account detail list is created, and no per-deletion identifier is retained.
Direct reads/writes are revoked even from service_role; owner/MFA overview is the UI API.

Validation: migration plus dedicated SQL assertions and the existing full erasure
regression suite inside a rolled-back transaction; eight existing admin component
tests; TypeScript; production build; responsive browser checks with fixture data.
Migration deployment rolls back the QA savepoint before committing the real schema,
so production starts at zero without counting test users.

Store download integration was not added: there is no configured store-report access
in the available project/connector configuration. Expo builds, registered accounts and
web visits are not substituted for Google Play or App Store download reports.
