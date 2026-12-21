-- Owner-only administration. Reuses the console's MFA and live-session checks.
create function public.console_is_owner() returns boolean
language sql stable security definer set search_path = public, pg_catalog as $$
 select public.support_is_staff() and exists(
   select 1 from public.support_staff where id=auth.uid() and role='owner' and active);
$$;
revoke all on function public.console_is_owner() from public,anon;
grant execute on function public.console_is_owner() to authenticated;

-- Minimal grant provenance; erasing either identity removes its associated record.
create table public.admin_entitlement_grants (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 granted_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.admin_entitlement_grants enable row level security;
revoke all on public.admin_entitlement_grants from public,anon,authenticated;
grant all on public.admin_entitlement_grants to service_role;

-- Private projection: no password hashes, tokens or auth metadata exposed.
create function public.admin_directory_rows() returns table(
 id uuid,email text,first_name text,last_name text,created_at timestamptz,
 subscription_status text,expires_at timestamptz,lifetime boolean,
 access_active boolean,profile_exists boolean,is_owner boolean,granted_at timestamptz)
language sql stable security definer set search_path = public, pg_catalog as $$
 select a.id,a.email::text,u.first_name::text,u.last_name::text,a.created_at,
   coalesce(u.subscription_status::text,'free'),u.subscription_expires_at,
   coalesce(u.subscription_lifetime,false),
   coalesce(u.subscription_status='active' and u.subscription_expires_at>now(),false),
   u.id is not null,exists(select 1 from public.support_staff s where s.id=a.id and s.role='owner'),
   g.created_at
 from auth.users a left join public.users u on u.id=a.id
 left join public.admin_entitlement_grants g on g.user_id=a.id
 where a.deleted_at is null and not coalesce(a.is_anonymous,false)
   and not exists(select 1 from public.account_deletions d where d.user_id=a.id);
$$;
revoke all on function public.admin_directory_rows() from public,anon,authenticated;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public, pg_catalog as $$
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
    and last_seq>staff_read_seq and not exists(select 1 from public.account_deletions d where d.user_id=t.user_id)));
end $$;

create function public.admin_users(p_search text default '',p_filter text default 'all',p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare result jsonb;
begin
 if not public.console_is_owner() then raise exception 'Owner MFA required' using errcode='42501'; end if;
 if p_search is null or length(p_search)>120 or p_filter is null or p_filter not in ('all','active','inactive','lifetime')
   or p_offset is null or p_offset<0 or p_limit is null or p_limit<1 or p_limit>100 then
   raise exception 'Invalid directory query' using errcode='22023';
 end if;
 with matched as materialized (
   select * from public.admin_directory_rows() d
   where (p_filter='all' or (p_filter='active' and access_active) or (p_filter='inactive' and not access_active) or (p_filter='lifetime' and lifetime))
     and (trim(p_search)='' or strpos(lower(concat_ws(' ',email,first_name,last_name,id::text)),lower(trim(p_search)))>0)
 ), page as (select * from matched order by created_at desc,id desc limit p_limit offset p_offset)
 select jsonb_build_object('total',(select count(*) from matched),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb),'as_of',now()) into result;
 return result;
end $$;

create function public.admin_grant_lifetime(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_catalog as $$
declare was_lifetime boolean;
begin
 -- Lock the actor membership so a concurrent revocation cannot race the grant.
 perform 1 from public.support_staff where id=auth.uid() for share;
 if not public.console_is_owner() then raise exception 'Owner MFA required' using errcode='42501'; end if;
 -- Same Auth-row lock order as account erasure. Never resurrect a deleted profile.
 perform 1 from auth.users where id=p_user and deleted_at is null and not coalesce(is_anonymous,false) for key share;
 if not found or exists(select 1 from public.account_deletions where user_id=p_user) then
   raise exception 'Account unavailable' using errcode='22023';
 end if;
 select subscription_lifetime into was_lifetime from public.users where id=p_user for update;
 if not found then raise exception 'Profile unavailable' using errcode='22023'; end if;
 if not was_lifetime then
   update public.users set subscription_lifetime=true where id=p_user;
   insert into public.admin_entitlement_grants(user_id,granted_by) values(p_user,auth.uid()) on conflict(user_id) do nothing;
 end if;
 return jsonb_build_object('user_id',p_user,'lifetime',true,'already_granted',was_lifetime);
end $$;

revoke all on function public.admin_overview(),public.admin_users(text,text,integer,integer),public.admin_grant_lifetime(uuid) from public,anon;
grant execute on function public.admin_overview(),public.admin_users(text,text,integer,integer),public.admin_grant_lifetime(uuid) to authenticated;
