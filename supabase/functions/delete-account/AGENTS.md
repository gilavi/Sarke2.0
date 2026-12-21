# Account erasure

POST uses the verified JWT caller only; never accepts a target ID from clients.
erase.ts owns resumable batched Storage API deletion before atomic SQL erasure.
SQL prepare/finish RPCs and manifest tables are service-role only. Auth/child rows
and the manifest disappear together. Never delete storage.objects with SQL: that
leaves actual object bytes behind. Storage failures must not return success.
No deleted-user archive or personal-data logging. Other users' objects and existing
unmatched-owner files outside this caller's proven scope must remain untouched.
