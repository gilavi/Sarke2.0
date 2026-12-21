# Account maintenance

Administrator-only Edge Function for confirmed profile edits and recovery emails.
Call console_is_admin and admin_prepare_account_action using the caller's JWT.
Never authorize with decoded claims alone or service-role console_is_admin calls.
The service key stays server-side. Only names and email may reach Admin Auth update;
never accept password, roles, plans, redirect destinations or arbitrary metadata.
Recovery uses the database email and the fixed production recovery URL.
Principal owner targets are blocked, including inactive owner membership.
The account-action audit contains UUIDs/action/status only and must be erased with
either associated account. core.ts is dependency-injected for unit tests.
