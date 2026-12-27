alter table public.users
  add column subscription_gift_starts_on date,
  add column subscription_gift_ends_on date,
  add constraint users_gift_period_check check (
    (subscription_gift_starts_on is null and subscription_gift_ends_on is null)
    or (
      subscription_gift_starts_on is not null and subscription_gift_ends_on is not null
      and subscription_gift_starts_on >= date '2000-01-01'
      and subscription_gift_ends_on <= date '9999-12-30'
      and subscription_gift_starts_on <= subscription_gift_ends_on
    )
  );

create function public.protect_gift_entitlement() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and (
    (tg_op = 'INSERT' and (new.subscription_gift_starts_on is not null or new.subscription_gift_ends_on is not null))
    or (tg_op = 'UPDATE' and (
      new.subscription_gift_starts_on is distinct from old.subscription_gift_starts_on
      or new.subscription_gift_ends_on is distinct from old.subscription_gift_ends_on
    ))
  ) then
    raise exception 'Entitlement is server managed' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_gift_entitlement() from public, anon, authenticated;
create trigger protect_gift_entitlement before insert or update on public.users
for each row execute function public.protect_gift_entitlement();

-- Use Tbilisi dates for both ends of the gift. The last selected day is included.
create function public.package_access(
  p_lifetime boolean, p_status text, p_paid_expiry timestamptz, p_from date, p_to date, p_at timestamptz
) returns table (status text, expires_at timestamptz, access_active boolean, paid_active boolean, gift_status text)
language sql stable set search_path = '' as $$
  with periods as (
    select coalesce(p_lifetime, false) as lifetime,
      coalesce(p_status = 'active' and p_paid_expiry > p_at and not p_lifetime, false) as paid,
      case
        when p_from is null or p_to is null then null
        when p_at < (p_from::timestamp at time zone 'Asia/Tbilisi') then 'scheduled'
        when p_at < ((p_to + 1)::timestamp at time zone 'Asia/Tbilisi') then 'active'
        else 'expired'
      end as gift,
      (p_to + 1)::timestamp at time zone 'Asia/Tbilisi' as gift_end
  )
  select case
      when lifetime or paid or gift = 'active' then 'active'
      when p_status in ('expired', 'active') or gift = 'expired' then 'expired'
      else 'free'
    end,
    case
      when lifetime then '9999-12-31T00:00:00Z'::timestamptz
      when paid or gift = 'active' then greatest(
        case when paid then p_paid_expiry end,
        case when gift = 'active' then gift_end end
      )
      else greatest(p_paid_expiry, case when gift = 'expired' then gift_end end)
    end,
    lifetime or paid or coalesce(gift = 'active', false), paid, gift
  from periods;
$$;
revoke all on function public.package_access(boolean,text,timestamptz,date,date,timestamptz) from public,anon,authenticated;

create function public.get_my_package_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'count',coalesce(u.pdf_count,0), 'limit',null, 'status',a.status,
    'isLocked',not a.access_active, 'expiresAt',a.expires_at, 'lifetime',u.subscription_lifetime,
    'paidActive',a.paid_active, 'cancelledAt',u.subscription_cancelled_at,
    'giftStatus',a.gift_status, 'giftStartsOn',u.subscription_gift_starts_on, 'giftEndsOn',u.subscription_gift_ends_on
  )
  from public.users u
  cross join lateral public.package_access(u.subscription_lifetime,u.subscription_status,u.subscription_expires_at,
    u.subscription_gift_starts_on,u.subscription_gift_ends_on,now()) a
  where u.id=auth.uid() and public.account_is_live();
$$;
revoke all on function public.get_my_package_access() from public,anon;
grant execute on function public.get_my_package_access() to authenticated;

create function public.admin_grant_timed_access(
  p_user uuid, p_from date, p_to date, p_expected_from date default null, p_expected_to date default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user public.users%rowtype;
  v_today date := (now() at time zone 'Asia/Tbilisi')::date;
begin
  perform 1 from public.support_staff where id=auth.uid() for share;
  if not public.console_is_admin() then
    raise exception 'Administrator MFA required' using errcode='42501';
  end if;

  -- Keep the same lock order as the permanent grant and account erasure.
  perform 1 from auth.users where id=p_user and deleted_at is null and not coalesce(is_anonymous,false) for key share;
  if not found or exists(select 1 from public.account_deletions where user_id=p_user)
    or exists(select 1 from public.support_staff where id=p_user and role='owner') then
    raise exception 'Account unavailable' using errcode='22023';
  end if;
  select * into v_user from public.users where id=p_user for update;
  if not found or v_user.subscription_lifetime then
    raise exception 'Profile unavailable for a timed grant' using errcode='22023';
  end if;

  if p_from is null or p_to is null or p_from < date '2000-01-01' or p_to > date '9999-12-30'
    or p_to < p_from or p_to < v_today
    or (p_from < v_today and p_from is distinct from v_user.subscription_gift_starts_on) then
    raise exception 'Invalid gift access period' using errcode='22023';
  end if;

  if (p_from,p_to) is distinct from (v_user.subscription_gift_starts_on,v_user.subscription_gift_ends_on) then
    if (p_expected_from,p_expected_to) is distinct from (v_user.subscription_gift_starts_on,v_user.subscription_gift_ends_on) then
      raise sqlstate 'PT409' using message='Gift period changed';
    end if;
    update public.users set subscription_gift_starts_on=p_from,subscription_gift_ends_on=p_to where id=p_user;
  end if;

  return (select jsonb_build_object(
    'gift_starts_on',p_from,'gift_ends_on',p_to,'gift_status',a.gift_status,
    'subscription_status',a.status,'expires_at',a.expires_at,'access_active',a.access_active
  ) from public.package_access(false,v_user.subscription_status,v_user.subscription_expires_at,p_from,p_to,now()) a);
end;
$$;
revoke all on function public.admin_grant_timed_access(uuid,date,date,date,date) from public,anon;
grant execute on function public.admin_grant_timed_access(uuid,date,date,date,date) to authenticated;

create function public.admin_package_rows() returns table(
  id uuid,email text,first_name text,last_name text,created_at timestamptz,
  subscription_status text,expires_at timestamptz,lifetime boolean,access_active boolean,
  profile_exists boolean,is_owner boolean,granted_at timestamptz,
  gift_starts_on date,gift_ends_on date,gift_status text,paid_active boolean
)
language sql stable security definer set search_path = '' as $$
  select a.id,a.email::text,u.first_name::text,u.last_name::text,a.created_at,
    access.status,access.expires_at,coalesce(u.subscription_lifetime,false),access.access_active,
    u.id is not null,exists(select 1 from public.support_staff s where s.id=a.id and s.role='owner'),g.created_at,
    u.subscription_gift_starts_on,u.subscription_gift_ends_on,access.gift_status,access.paid_active
  from auth.users a
  left join public.users u on u.id=a.id
  left join public.admin_entitlement_grants g on g.user_id=a.id
  cross join lateral public.package_access(u.subscription_lifetime,u.subscription_status,u.subscription_expires_at,
    u.subscription_gift_starts_on,u.subscription_gift_ends_on,now()) access
  where a.deleted_at is null and not coalesce(a.is_anonymous,false)
    and not exists(select 1 from public.account_deletions d where d.user_id=a.id);
$$;
revoke all on function public.admin_package_rows() from public,anon,authenticated;

create or replace function public.admin_directory_rows() returns table(
  id uuid,email text,first_name text,last_name text,created_at timestamptz,subscription_status text,
  expires_at timestamptz,lifetime boolean,access_active boolean,profile_exists boolean,is_owner boolean,granted_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select d.id,d.email,d.first_name,d.last_name,d.created_at,d.subscription_status,d.expires_at,d.lifetime,
    d.access_active,d.profile_exists,d.is_owner,d.granted_at from public.admin_package_rows() d;
$$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
  select jsonb_build_object('total',count(*),'active',count(*) filter(where access_active),
    'inactive',count(*) filter(where not access_active),'lifetime',count(*) filter(where lifetime),
    'monthly_active',count(*) filter(where paid_active),
    'gift_active',count(*) filter(where gift_status='active' and not paid_active and not lifetime),
    'registered_30_days',count(*) filter(where created_at>=now()-interval '30 days'),
    'as_of',now()) into result from public.admin_package_rows();
  return result || jsonb_build_object('unread_chats',(
    select count(*) from public.support_threads t where last_sender_kind='customer'
      and last_seq>staff_read_seq and not exists(select 1 from public.account_deletions d where d.user_id=t.user_id)),
    'deleted_accounts',(select deleted_accounts from public.account_deletion_totals where singleton),
    'deletion_tracking_started_at',(select tracking_started_at from public.account_deletion_totals where singleton));
end;
$$;

create or replace function public.increment_pdf_count(user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user public.users%rowtype;
  v_count integer;
  v_active boolean;
begin
  if user_id is null or auth.uid() is distinct from user_id or not public.account_is_live() then
    raise exception 'unauthorized' using errcode='42501';
  end if;
  select * into v_user from public.users where id=user_id for update;
  if not found then raise exception 'user not found'; end if;
  v_count := coalesce(v_user.pdf_count,0);
  select a.access_active into v_active from public.package_access(
    v_user.subscription_lifetime,v_user.subscription_status,v_user.subscription_expires_at,
    v_user.subscription_gift_starts_on,v_user.subscription_gift_ends_on,now()) a;
  if not v_active then
    return jsonb_build_object('allowed',false,'count',v_count,'limit',null,'reason','activation_required');
  end if;
  v_count := least(v_count::bigint+1,2147483647)::integer;
  update public.users set pdf_count=v_count where id=user_id;
  return jsonb_build_object('allowed',true,'count',v_count,'limit',null);
end;
$$;

create or replace function public.admin_users_filtered(p_search text default '',p_filter text default 'all',
 p_from date default null,p_to date default null,p_sort text default 'newest',
 p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if p_search is null or length(p_search)>120 or p_filter is null
  or p_filter not in ('all','active','inactive','lifetime','monthly','expired','expiring','gift')
  or p_sort is null or p_sort not in ('newest','oldest','name','expiry')
  or p_from>p_to or p_offset is null or p_offset<0 or p_limit is null or p_limit<1 or p_limit>100 then
  raise exception 'Invalid directory query' using errcode='22023';
 end if;
 with matched as materialized (
  select * from public.admin_package_rows() d
  where (p_filter='all' or (p_filter='active' and access_active) or (p_filter='inactive' and not access_active)
   or (p_filter='lifetime' and lifetime) or (p_filter='monthly' and paid_active) or (p_filter='gift' and gift_status is not null and not lifetime)
   or (p_filter='expired' and not access_active and subscription_status='expired' and expires_at<=now())
   or (p_filter='expiring' and access_active and not lifetime and expires_at<=now()+interval '7 days'))
   and (trim(p_search)='' or strpos(lower(concat_ws(' ',email,first_name,last_name,id::text)),lower(trim(p_search)))>0)
   and (p_from is null or created_at >= (p_from::timestamp at time zone 'Asia/Tbilisi'))
   and (p_to is null or created_at < ((p_to+1)::timestamp at time zone 'Asia/Tbilisi'))
 ), ranked as (
  select d.*,row_number() over(order by
   case when p_sort='oldest' then created_at end asc nulls last,
   case when p_sort='name' then nullif(lower(trim(concat_ws(' ',first_name,last_name))),'') end asc nulls last,
   case when p_sort='expiry' and not lifetime then expires_at end asc nulls last,
   created_at desc nulls last,id desc) as position
  from matched d
 ), page as (select * from ranked order by position limit p_limit offset p_offset)
 select jsonb_build_object('total',(select count(*) from matched),
  'items',coalesce((select jsonb_agg(to_jsonb(page)-'position' order by position) from page),'[]'::jsonb),
  'as_of',now()) into result;
 return result;
end $$;
revoke all on function public.admin_users_filtered(text,text,date,date,text,integer,integer) from public,anon;
grant execute on function public.admin_users_filtered(text,text,date,date,text,integer,integer) to authenticated;
