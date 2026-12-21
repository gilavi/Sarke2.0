-- Anonymous aggregate only: no deleted identity, email, per-user record or timestamp.
create table public.account_deletion_totals (
 singleton boolean primary key default true check(singleton),
 deleted_accounts bigint not null default 0 check(deleted_accounts >= 0),
 tracking_started_at timestamptz not null default now()
);
insert into public.account_deletion_totals(singleton) values(true);
alter table public.account_deletion_totals enable row level security;
revoke all on public.account_deletion_totals from public,anon,authenticated,service_role;

create function public.count_deleted_account() returns trigger
language plpgsql security definer set search_path=public,pg_catalog as $$
begin
 -- Anonymous sessions are not registered accounts. Only trusted app_metadata can
 -- mark disposable QA accounts; customer-editable user_metadata cannot opt out.
 if not coalesce(old.is_anonymous,false)
   and not coalesce(old.raw_app_meta_data @> '{"internal_test_account":true}'::jsonb,false) then
   update public.account_deletion_totals set deleted_accounts=deleted_accounts+1 where singleton;
   if not found then raise exception 'Deletion counter unavailable'; end if;
 end if;
 return old;
end $$;
revoke all on function public.count_deleted_account() from public,anon,authenticated,service_role;
-- Counts only actual hard deletes, in the same transaction. Failed cleanup,
-- rolled-back deletes and retries of an already removed ID cannot increment it.
create trigger count_deleted_account after delete on auth.users
for each row execute function public.count_deleted_account();

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path=public,pg_catalog as $$
declare result jsonb;
begin
 if not public.console_is_owner() then raise exception 'Owner MFA required' using errcode='42501'; end if;
 select jsonb_build_object('total',count(*),'active',count(*) filter(where access_active),
   'inactive',count(*) filter(where not access_active),
   'lifetime',count(*) filter(where lifetime),
   'monthly_active',count(*) filter(where access_active and not lifetime),
   'registered_30_days',count(*) filter(where created_at>=now()-interval '30 days'),
   'as_of',now()) into result from public.admin_directory_rows();
 return result || jsonb_build_object('unread_chats',(
   select count(*) from public.support_threads t where last_sender_kind='customer'
    and last_seq>staff_read_seq and not exists(select 1 from public.account_deletions d where d.user_id=t.user_id)),
   'deleted_accounts',(select deleted_accounts from public.account_deletion_totals where singleton),
   'deletion_tracking_started_at',(select tracking_started_at from public.account_deletion_totals where singleton));
end $$;
revoke all on function public.admin_overview() from public,anon;
grant execute on function public.admin_overview() to authenticated;
