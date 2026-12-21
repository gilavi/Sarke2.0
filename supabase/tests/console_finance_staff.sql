-- Run inside a transaction and roll back ALL fixtures. No bank calls or real grants.
insert into auth.users(id,email,email_confirmed_at,created_at) values
 ('81000000-0000-4000-8000-000000000001','finance-a@example.invalid',now(),now()),
 ('81000000-0000-4000-8000-000000000002','finance-b@example.invalid',now(),now()),
 ('81000000-0000-4000-8000-000000000003','finance-admin@example.invalid',now(),now()),
 ('81000000-0000-4000-8000-000000000004','finance-operator@example.invalid',now(),now());
insert into public.support_staff(id,role) values
 ('81000000-0000-4000-8000-000000000003','admin'),('81000000-0000-4000-8000-000000000004','operator');
insert into auth.sessions(id,user_id) values
 ('82000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000003'),
 ('82000000-0000-4000-8000-000000000004','81000000-0000-4000-8000-000000000004');
insert into auth.sessions(id,user_id) select '82000000-0000-4000-8000-000000000001',id from public.support_staff where role='owner';
insert into public.activation_orders(user_id,bog_order_id,amount_tetri,status,granted_at) values
 ('81000000-0000-4000-8000-000000000001','finance-qa-old',50,'success','2001-01-01 20:00:00Z'),
 ('81000000-0000-4000-8000-000000000002','finance-qa-new',2499,'success','2001-01-02 19:59:59Z'),
 ('81000000-0000-4000-8000-000000000002','finance-qa-refund',2499,'refunded','2001-01-02 20:00:00Z'),
 ('81000000-0000-4000-8000-000000000002','finance-qa-pending',2499,'pending',null);
insert into public.payment_records(user_id,bog_order_id,amount,currency,status,created_at,raw_callback) values
 ('81000000-0000-4000-8000-000000000001','finance-qa-old',0.50,'GEL','success','2001-01-01 20:00Z',null),
 ('81000000-0000-4000-8000-000000000002','finance-qa-refund',24.99,'GEL','success','2001-01-02 20:00Z',null),
 ('81000000-0000-4000-8000-000000000001','finance-qa-legacy',19,'GEL','success','2001-01-03 00:00Z',null),
 ('81000000-0000-4000-8000-000000000001','finance-qa-legacy',19,'GEL','refunded','2001-02-01 00:00Z','{"purchase_units":{"refund_amount":"5.00"},"order_status":{"key":"refunded_partially"}}'),
 ('81000000-0000-4000-8000-000000000002','finance-qa-failed',999,'GEL','failed','2001-01-03 00:00Z',null);

-- Customer, operator, and AAL1 administrator have no administrative access.
do $$ declare claims jsonb; who text; begin
 foreach who in array array['customer','operator','aal1'] loop
  claims:=case who
   when 'customer' then '{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}'::jsonb
   when 'operator' then '{"sub":"81000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2","session_id":"82000000-0000-4000-8000-000000000004"}'::jsonb
   else '{"sub":"81000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1","session_id":"82000000-0000-4000-8000-000000000003"}'::jsonb end;
  perform set_config('request.jwt.claims',claims::text,true);
  begin perform public.admin_finance(); raise exception 'Finance allowed: %',who; exception when insufficient_privilege then null; end;
  begin perform public.admin_staff_list(); raise exception 'Staff allowed: %',who; exception when insufficient_privilege then null; end;
  begin perform public.admin_staff_set('81000000-0000-4000-8000-000000000001','admin'); raise exception 'Escalation allowed: %',who; exception when insufficient_privilege then null; end;
 end loop;
end $$;
select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"82000000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
do $$ declare d jsonb; begin
 if not public.console_is_admin() or public.console_is_owner() then raise exception 'Admin boundary incorrect'; end if;
 perform public.admin_overview(); perform public.admin_users(); perform public.admin_staff_list();
 d:=public.admin_finance('2001-01-01','2001-01-31');
 if (d->'totals'->'selected'->>'gross_tetri')::bigint<>6948 or (d->'totals'->'selected'->>'refund_tetri')::bigint<>2999
  or (d->'totals'->'selected'->>'net_tetri')::bigint<>3949 or (d->>'total')::int<>4 then raise exception 'Actual amounts/refunds/deduplication incorrect: %',d; end if;
 d:=public.admin_finance('2001-01-02','2001-01-02');
 if (d->'totals'->'selected'->>'net_tetri')::int<>2549 or (d->>'total')::int<>2 then raise exception 'Tbilisi day bounds incorrect'; end if;
 if jsonb_array_length(public.admin_finance('2001-01-01','2001-01-31',3,2)->'items')<>1 then raise exception 'Pagination incorrect'; end if;
 begin perform public.admin_finance('2001-02-01','2001-01-01'); raise exception 'Invalid dates allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.admin_finance(null,null,0,101); raise exception 'Unbounded page'; exception when invalid_parameter_value then null; end;
 begin perform 1 from public.finance_payment_rows; raise exception 'Private payments readable'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.finance_deleted_daily; raise exception 'Private totals readable'; exception when insufficient_privilege then null; end;
 begin update public.support_staff set role='owner' where id=auth.uid(); raise exception 'Direct role write'; exception when insufficient_privilege then null; end;
 begin perform public.admin_staff_set(auth.uid(),'none'); raise exception 'Own role changed'; exception when insufficient_privilege then null; end;
 perform public.admin_staff_set('81000000-0000-4000-8000-000000000001','operator');
 begin perform public.admin_staff_set('81000000-0000-4000-8000-000000000001','admin'); raise exception 'Stale role allowed'; exception when serialization_failure then null; end;
end $$;
reset role;
do $$ declare v timestamptz; owner_id uuid; begin
 select id into owner_id from public.support_staff where role='owner';
 begin perform public.admin_staff_set(owner_id,'operator'); raise exception 'Principal modified'; exception when insufficient_privilege then null; end;
 select modified_at into v from public.support_staff where id='81000000-0000-4000-8000-000000000001';
 perform public.admin_staff_set('81000000-0000-4000-8000-000000000001','admin',v);
 if exists(select 1 from public.users where id='81000000-0000-4000-8000-000000000001' and subscription_lifetime) then raise exception 'Role activated package'; end if;
 if not exists(select 1 from public.admin_staff_changes where user_id='81000000-0000-4000-8000-000000000001') then raise exception 'Missing role audit'; end if;
end $$;

-- Missing/invalid refund details fail closed: never claim an exact net amount.
savepoint malformed;
insert into public.payment_records(user_id,bog_order_id,amount,currency,status,created_at) values
 ('81000000-0000-4000-8000-000000000002','finance-qa-unknown',24.99,'GEL','success','2001-01-03 00:00Z'),
 ('81000000-0000-4000-8000-000000000002','finance-qa-unknown',24.99,'GEL','refunded','2001-01-03 00:00Z');
do $$ declare d jsonb; begin
 d:=public.admin_finance('2001-01-01','2001-01-31');
 if d->'totals'->'selected'->'net_tetri'<>'null'::jsonb or (d->'totals'->'selected'->>'issues')::int<>1 then raise exception 'Unknown refund treated as exact'; end if;
end $$;
rollback to savepoint malformed;

-- Hard deletion preserves daily sums atomically while erasing source rows, identity and role audit.
select public.prepare_account_deletion('81000000-0000-4000-8000-000000000001');
select public.finish_account_deletion('81000000-0000-4000-8000-000000000001');
select public.finish_account_deletion('81000000-0000-4000-8000-000000000001');
do $$ declare d jsonb; begin
 d:=public.admin_finance('2001-01-01','2001-01-31');
 if (d->'totals'->'selected'->>'net_tetri')::int<>3949 or (d->'totals'->'selected'->>'anonymous_purchases')::int<>2
  or (d->>'total')::int<>2 then raise exception 'Anonymous retention or retry double count'; end if;
 if exists(select 1 from public.payment_records where user_id='81000000-0000-4000-8000-000000000001')
  or exists(select 1 from public.activation_orders where user_id='81000000-0000-4000-8000-000000000001')
  or exists(select 1 from public.admin_staff_changes where user_id='81000000-0000-4000-8000-000000000001') then raise exception 'Individual records retained'; end if;
end $$;
-- Revoked staff and revoked sessions lose access immediately.
update public.support_staff set active=false where id='81000000-0000-4000-8000-000000000003';
do $$ begin begin perform public.admin_finance(); raise exception 'Revoked admin allowed'; exception when insufficient_privilege then null; end; end $$;
update public.support_staff set active=true where id='81000000-0000-4000-8000-000000000003';
delete from auth.sessions where id='82000000-0000-4000-8000-000000000003';
do $$ begin begin perform public.admin_staff_list(); raise exception 'Revoked session allowed'; exception when insufficient_privilege then null; end; end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal2','session_id','82000000-0000-4000-8000-000000000001')::text,true);
do $$ begin perform public.admin_finance(); perform public.admin_staff_list(); end $$;
select 'finance, anonymity, roles, MFA and erasure checks passed' as result;
