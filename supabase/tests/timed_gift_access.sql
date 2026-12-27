-- Run in a transaction rolled back by the deployment check.
do $$
declare a record;
begin
  select * into a from public.package_access(false,'free',null,'2030-02-01','2030-02-02','2030-01-31 19:59:59Z');
  if a.access_active or a.gift_status<>'scheduled' then raise exception 'Gift active before local midnight'; end if;
  select * into a from public.package_access(false,'free',null,'2030-02-01','2030-02-02','2030-01-31 20:00:00Z');
  if not a.access_active or a.gift_status<>'active' or a.expires_at<>'2030-02-02 20:00:00Z' then raise exception 'Gift start failed'; end if;
  select * into a from public.package_access(false,'free',null,'2030-02-01','2030-02-02','2030-02-02 19:59:59Z');
  if not a.access_active then raise exception 'Gift last day is not included'; end if;
  select * into a from public.package_access(false,'free',null,'2030-02-01','2030-02-02','2030-02-02 20:00:00Z');
  if a.access_active or a.gift_status<>'expired' then raise exception 'Gift end failed'; end if;
  select * into a from public.package_access(false,'active','2030-02-11Z','2030-02-01','2030-02-02','2030-02-03Z');
  if not a.access_active or not a.paid_active or a.expires_at<>'2030-02-11Z' then raise exception 'Gift expiration interrupted a paid plan'; end if;
  select * into a from public.package_access(true,'active','9999-12-31Z',null,null,'2030-02-03Z');
  if not a.access_active or a.paid_active then raise exception 'Permanent access changed'; end if;
end $$;

insert into auth.users(id,email) values
 ('91270000-0000-4000-8000-000000000001','timed-gift-test@example.invalid'),
 ('91270000-0000-4000-8000-000000000002','timed-gift-operator@example.invalid');
insert into public.support_staff(id,role) values('91270000-0000-4000-8000-000000000002','operator');
insert into auth.sessions(id,user_id) select '92270000-0000-4000-8000-000000000001',id from public.support_staff where role='owner';
insert into auth.sessions(id,user_id) values('92270000-0000-4000-8000-000000000002','91270000-0000-4000-8000-000000000002');
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),
  'role','authenticated','aal','aal2','session_id','92270000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$
declare
  d date := (now() at time zone 'Asia/Tbilisi')::date;
  target uuid := '91270000-0000-4000-8000-000000000001';
  gift jsonb;
begin
  gift := public.admin_grant_timed_access(target,d+1,d+2);
  if gift->>'gift_status'<>'scheduled' then raise exception 'Scheduling failed'; end if;
  if (public.admin_users_filtered('timed-gift-test','gift')->>'total')::integer<>1 then raise exception 'Gift filter missing scheduled account'; end if;
  begin
    perform public.admin_grant_timed_access(target,d,d+2);
    raise exception 'Missing edit conflict';
  exception when sqlstate 'PT409' then null; end;
  gift := public.admin_grant_timed_access(target,d,d+2,d+1,d+2);
  if gift->>'gift_status'<>'active' then raise exception 'Grant did not activate'; end if;
  perform public.admin_grant_timed_access(target,d,d+2);
  begin
    perform public.admin_grant_timed_access(target,d+2,d+1,d,d+2);
    raise exception 'Reversed dates accepted';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;

select set_config('request.jwt.claims','{"sub":"91270000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2","session_id":"92270000-0000-4000-8000-000000000002"}',true);
set local role authenticated;
do $$ begin
  begin
    perform public.admin_grant_timed_access('91270000-0000-4000-8000-000000000001',current_date,current_date);
    raise exception 'Operator allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

select set_config('request.jwt.claims','{"sub":"91270000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$
declare target uuid := '91270000-0000-4000-8000-000000000001';
begin
  if not (public.increment_pdf_count(target)->>'allowed')::boolean then raise exception 'Active gift cannot generate PDFs'; end if;
  if public.get_my_package_access()->>'status'<>'active' then raise exception 'Customer entitlement is stale'; end if;
  begin
    update public.users set subscription_gift_ends_on=current_date+100 where id=target;
    raise exception 'Customer updated own gift';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if exists(select 1 from public.payment_records where user_id='91270000-0000-4000-8000-000000000001')
    or exists(select 1 from public.users where id='91270000-0000-4000-8000-000000000001' and
      (subscription_status<>'free' or subscription_lifetime or subscription_expires_at is not null))
  then raise exception 'Gift altered paid access or created a payment'; end if;
end $$;
update public.users set subscription_gift_starts_on=current_date-3,subscription_gift_ends_on=current_date-2
where id='91270000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  if (public.increment_pdf_count('91270000-0000-4000-8000-000000000001')->>'allowed')::boolean
    or public.get_my_package_access()->>'status'<>'expired' then raise exception 'Expired gift still grants access'; end if;
end $$;
reset role;
select 'gift boundaries, existing packages, conflict, authorization, and payment isolation passed' as result;
