-- Full administrators and support-only operators share the existing live-session/MFA boundary.
alter table public.support_staff drop constraint support_staff_role_check;
alter table public.support_staff add constraint support_staff_role_check check(role in ('owner','admin','operator'));
alter table public.support_staff add column modified_at timestamptz not null default now();
create function public.console_is_admin() returns boolean
language sql stable security definer set search_path=public,pg_catalog as $$
 select public.support_is_staff() and exists(select 1 from public.support_staff where id=auth.uid() and active and role in ('owner','admin'));
$$;
revoke all on function public.console_is_admin() from public,anon;
grant execute on function public.console_is_admin() to authenticated;
-- Preserve existing validation, principal protection and grants; only expand the administrator boundary.
do $$ declare signature text; definition text; begin
 foreach signature in array array['public.admin_overview()','public.admin_users(text,text,integer,integer)',
  'public.admin_grant_lifetime(uuid)','public.admin_prepare_account_action(uuid,text,text)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  if strpos(definition,'public.console_is_owner()')=0 then raise exception 'Unexpected admin guard: %',signature; end if;
  execute replace(replace(definition,'public.console_is_owner()','public.console_is_admin()'),'Owner MFA required','Administrator MFA required');
 end loop;
end $$;

create table public.admin_staff_changes (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid not null references auth.users(id) on delete cascade,
 previous_role text, previous_active boolean, next_role text not null, next_active boolean not null,
 created_at timestamptz not null default now()
);
alter table public.admin_staff_changes enable row level security;
revoke all on public.admin_staff_changes from public,anon,authenticated;
grant all on public.admin_staff_changes to service_role;

create function public.admin_staff_list() returns jsonb
language plpgsql stable security definer set search_path=public,pg_catalog as $$
begin
 if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'role',s.role,'active',s.active,'modified_at',s.modified_at,
  'email',a.email,'first_name',u.first_name,'last_name',u.last_name,
  'mfa_ready',exists(select 1 from auth.mfa_factors f where f.user_id=s.id and f.status='verified' and f.factor_type='totp'))
  order by case s.role when 'owner' then 0 when 'admin' then 1 else 2 end,a.email)
  from public.support_staff s join auth.users a on a.id=s.id left join public.users u on u.id=s.id
  where a.deleted_at is null and not exists(select 1 from public.account_deletions d where d.user_id=s.id)), '[]'::jsonb);
end $$;

create function public.admin_staff_set(p_user uuid,p_role text,p_expected_version timestamptz default null) returns jsonb
language plpgsql security definer set search_path=public,pg_catalog as $$
declare previous public.support_staff; new_role text; new_active boolean;
begin
 if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if p_role is null or p_role not in ('admin','operator','none') then raise exception 'Invalid role' using errcode='22023'; end if;
 -- Serialize role changes, then lock actor against concurrent removal.
 perform pg_advisory_xact_lock(72200200);
 perform 1 from public.support_staff where id=auth.uid() for share;
 if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if p_user=auth.uid() or exists(select 1 from public.support_staff where id=p_user and role='owner') then
  raise exception 'Protected account' using errcode='42501';
 end if;
 perform 1 from auth.users where id=p_user and deleted_at is null and not coalesce(is_anonymous,false)
  and email_confirmed_at is not null for key share;
 if not found or exists(select 1 from public.account_deletions where user_id=p_user)
  or not exists(select 1 from public.users where id=p_user) then raise exception 'Account unavailable or email unverified' using errcode='22023'; end if;
 select * into previous from public.support_staff where id=p_user for update;
 if previous.modified_at is distinct from p_expected_version then raise exception 'Membership changed; refresh' using errcode='40001'; end if;
 if previous.id is null and p_role='none' then raise exception 'Membership not found' using errcode='22023'; end if;
 new_active:=p_role<>'none'; new_role:=case when new_active then p_role else previous.role end;
 insert into public.support_staff(id,role,active,modified_at) values(p_user,new_role,new_active,clock_timestamp())
  on conflict(id) do update set role=excluded.role,active=excluded.active,modified_at=excluded.modified_at;
 insert into public.admin_staff_changes(user_id,actor_id,previous_role,previous_active,next_role,next_active)
  values(p_user,auth.uid(),previous.role,previous.active,new_role,new_active);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.admin_staff_list(),public.admin_staff_set(uuid,text,timestamptz) from public,anon;
grant execute on function public.admin_staff_list(),public.admin_staff_set(uuid,text,timestamptz) to authenticated;

-- Exact decimal parsing, not floating point or current-price multiplication.
create function public.finance_tetri(value text) returns bigint language sql immutable set search_path=pg_catalog as $$
 select case when value ~ '^\d{1,12}(\.\d{1,2})?$' then (value::numeric*100)::bigint else null end;
$$;
revoke all on function public.finance_tetri(text) from public,anon,authenticated;

-- Private projection. Never return bank identifiers, raw receipts or card details to the browser.
-- Canonical activation orders supersede duplicate/out-of-order status callbacks.
create view public.finance_payment_rows as
with purchases as (
 select a.id,a.user_id,a.bog_order_id,a.granted_at paid_at,a.amount_tetri::bigint gross_tetri,a.currency,
  case when a.status='refunded' then a.amount_tetri::bigint else 0::bigint end refund_tetri
 from public.activation_orders a where a.granted_at is not null
 union all
 select p.id,p.user_id,p.bog_order_id,p.created_at,public.finance_tetri(p.amount::text),p.currency,
  case when r.id is null then 0::bigint
   when r.raw_callback->'purchase_units'->>'refund_amount' is not null then public.finance_tetri(r.raw_callback->'purchase_units'->>'refund_amount')
   when r.raw_callback->'order_status'->>'key'='refunded' then public.finance_tetri(p.amount::text)
   else null end
 from public.payment_records p left join public.payment_records r on r.bog_order_id=p.bog_order_id and r.status='refunded'
 where p.status='success' and not exists(select 1 from public.activation_orders a where a.bog_order_id=p.bog_order_id)
), checked as (
 select p.*, p.currency='GEL' and p.gross_tetri>0 valid_amount,
  p.refund_tetri is not null and p.refund_tetri>=0 and p.refund_tetri<=p.gross_tetri valid_refund
 from purchases p join auth.users a on a.id=p.user_id
 where not coalesce(a.raw_app_meta_data @> '{"internal_test_account":true}',false)
)
select id,user_id,paid_at,(paid_at at time zone 'Asia/Tbilisi')::date purchase_day,
 case when valid_amount then gross_tetri else 0 end gross_tetri,
 case when valid_amount and valid_refund then refund_tetri else 0 end refund_tetri,
 case when valid_amount and valid_refund then 0 else 1 end issues
from checked;
revoke all on public.finance_payment_rows from public,anon,authenticated,service_role;

-- Retain ONLY daily sums at hard deletion. No account/payment identifiers, emails or precise times.
create table public.finance_deleted_daily (
 day date primary key,gross_tetri bigint not null,refund_tetri bigint not null,
 purchases bigint not null,issues bigint not null,
 check(gross_tetri>=0 and refund_tetri>=0 and purchases>=0 and issues>=0)
);
alter table public.finance_deleted_daily enable row level security;
revoke all on public.finance_deleted_daily from public,anon,authenticated,service_role;
create function public.finance_preserve_deleted_totals() returns trigger
language plpgsql security definer set search_path=public,pg_catalog as $$
begin
 insert into public.finance_deleted_daily(day,gross_tetri,refund_tetri,purchases,issues)
 select purchase_day,sum(gross_tetri),sum(refund_tetri),count(*),sum(issues)
 from public.finance_payment_rows where user_id=old.id group by purchase_day
 on conflict(day) do update set gross_tetri=finance_deleted_daily.gross_tetri+excluded.gross_tetri,
  refund_tetri=finance_deleted_daily.refund_tetri+excluded.refund_tetri,
  purchases=finance_deleted_daily.purchases+excluded.purchases,issues=finance_deleted_daily.issues+excluded.issues;
 return old;
end $$;
revoke all on function public.finance_preserve_deleted_totals() from public,anon,authenticated,service_role;
create trigger finance_preserve_deleted_totals before delete on auth.users
 for each row execute function public.finance_preserve_deleted_totals();

create function public.admin_finance(p_from date default null,p_to date default null,p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path=public,pg_catalog as $$
declare result jsonb; month_start date:=date_trunc('month',now() at time zone 'Asia/Tbilisi')::date;
begin
 if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if p_from>p_to or p_offset is null or p_offset<0 or p_limit is null or p_limit<1 or p_limit>100 then raise exception 'Invalid finance query' using errcode='22023'; end if;
 with live as materialized(select * from public.finance_payment_rows),
 daily as materialized(
  select purchase_day as day,sum(gross_tetri) as gross,sum(refund_tetri) as refund,count(*) as purchases,sum(issues) as issues,0::bigint as anonymous
  from live group by purchase_day
  union all select day,gross_tetri,refund_tetri,purchases,issues,purchases from public.finance_deleted_daily
 ), periods as (select 'all' name union all select 'month' union all select 'selected'),
 totals as (select p.name,coalesce(sum(d.gross),0) gross_tetri,coalesce(sum(d.refund),0) refund_tetri,
  case when coalesce(sum(d.issues),0)=0 then coalesce(sum(d.gross-d.refund),0) else null end net_tetri,
  coalesce(sum(d.purchases),0) purchases,coalesce(sum(d.issues),0) issues,coalesce(sum(d.anonymous),0) anonymous_purchases
  from periods p left join daily d on p.name='all' or
   (p.name='month' and d.day>=month_start and d.day<(month_start+interval '1 month')::date) or
   (p.name='selected' and (p_from is null or d.day>=p_from) and (p_to is null or d.day<=p_to)) group by p.name
 ), matched as materialized(
  select l.id,l.user_id,l.paid_at,l.gross_tetri,l.refund_tetri,l.issues,a.email,u.first_name,u.last_name
  from live l join auth.users a on a.id=l.user_id left join public.users u on u.id=l.user_id
  where (p_from is null or l.purchase_day>=p_from) and (p_to is null or l.purchase_day<=p_to)
   and not exists(select 1 from public.account_deletions d where d.user_id=l.user_id)
 ), page as (select * from matched order by paid_at desc,id desc limit p_limit offset p_offset)
 select jsonb_build_object('totals',(select jsonb_object_agg(name,to_jsonb(t)-'name') from totals t),
  'items',coalesce((select jsonb_agg(to_jsonb(page) order by paid_at desc,id desc) from page),'[]'::jsonb),
  'total',(select count(*) from matched),'as_of',now(),'timezone','Asia/Tbilisi') into result;
 return result;
end $$;
revoke all on function public.admin_finance(date,date,integer,integer) from public,anon;
grant execute on function public.admin_finance(date,date,integer,integer) to authenticated;
