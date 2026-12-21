-- Owner-authorized account maintenance; no credentials or previous PII in audit rows.
create table public.admin_account_actions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete cascade,
 action text not null check(action in ('profile','recovery')),
 status text not null default 'pending' check(status in ('pending','succeeded','failed')),
 created_at timestamptz not null default now(),
 completed_at timestamptz
);
create index admin_account_actions_target on public.admin_account_actions(user_id,created_at desc);
alter table public.admin_account_actions enable row level security;
revoke all on public.admin_account_actions from public,anon,authenticated;
grant all on public.admin_account_actions to service_role;

create function public.admin_prepare_account_action(p_user uuid,p_action text,p_expected_email text) returns jsonb
language plpgsql security definer set search_path=public,pg_catalog as $$
declare target_email text; operation uuid;
begin
 perform 1 from public.support_staff where id=auth.uid() for share;
 if not public.console_is_owner() then raise exception 'Owner MFA required' using errcode='42501'; end if;
 if p_action is null or p_action not in ('profile','recovery') then raise exception 'Invalid action' using errcode='22023'; end if;
 select email into target_email from auth.users where id=p_user and deleted_at is null and not coalesce(is_anonymous,false) for update;
 if not found or exists(select 1 from public.account_deletions where user_id=p_user) then
   raise exception 'Account unavailable' using errcode='22023';
 end if;
 -- Includes inactive owner membership. The principal is never editable through this feature.
 if exists(select 1 from public.support_staff where id=p_user and role='owner') then
   raise exception 'Protected owner' using errcode='42501';
 end if;
 if nullif(target_email,'') is null or p_expected_email is distinct from target_email then
   raise exception 'Account changed; refresh' using errcode='40001';
 end if;
 if not exists(select 1 from public.users where id=p_user) then raise exception 'Profile unavailable' using errcode='22023'; end if;
 if exists(select 1 from public.admin_account_actions where user_id=p_user and
   ((status='pending' and created_at>now()-interval '5 minutes') or
    (p_action='recovery' and action='recovery' and created_at>now()-interval '60 seconds')))
   or (select count(*) from public.admin_account_actions where actor_id=auth.uid() and action='recovery' and created_at>now()-interval '1 hour')>=20 and p_action='recovery'
 then raise exception 'Please wait before retrying' using errcode='P0001'; end if;
 insert into public.admin_account_actions(user_id,actor_id,action) values(p_user,auth.uid(),p_action) returning id into operation;
 return jsonb_build_object('id',operation,'email',target_email);
end $$;
revoke all on function public.admin_prepare_account_action(uuid,text,text) from public,anon;
grant execute on function public.admin_prepare_account_action(uuid,text,text) to authenticated;

-- Auth API is the source of identity changes. Mirror only display fields, atomically
-- inside the Auth update transaction; never metadata roles, plans or payment fields.
create function public.sync_account_identity() returns trigger
language plpgsql security definer set search_path=public,pg_catalog as $$
begin
 if new.email is distinct from old.email
   or new.raw_user_meta_data->>'first_name' is distinct from old.raw_user_meta_data->>'first_name'
   or new.raw_user_meta_data->>'last_name' is distinct from old.raw_user_meta_data->>'last_name' then
   if exists(select 1 from public.account_deletions where user_id=new.id) then raise exception 'Account deletion pending'; end if;
   update public.users set email=new.email,
     first_name=coalesce(new.raw_user_meta_data->>'first_name',''),
     last_name=coalesce(new.raw_user_meta_data->>'last_name','') where id=new.id;
 end if;
 return new;
end $$;
revoke all on function public.sync_account_identity() from public,anon,authenticated;
create trigger sync_account_identity after update of email,raw_user_meta_data on auth.users
for each row execute function public.sync_account_identity();
