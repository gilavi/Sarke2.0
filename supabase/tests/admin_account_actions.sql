-- Transaction-only: run with the migration, then ROLLBACK (or QA savepoint).
insert into auth.users(id,email,raw_user_meta_data) values
 ('63000000-0000-4000-8000-000000000001','account-qa@example.invalid','{"first_name":"Before","last_name":"Test"}'),
 ('63000000-0000-4000-8000-000000000002','operator-qa@example.invalid','{}');
insert into public.support_staff(id,role) values('63000000-0000-4000-8000-000000000002','operator');
insert into auth.sessions(id,user_id) select '64000000-0000-4000-8000-000000000001',id from public.support_staff where role='owner';
insert into auth.sessions(id,user_id) values('64000000-0000-4000-8000-000000000002','63000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claims','{"sub":"63000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 begin perform public.admin_prepare_account_action(auth.uid(),'profile','account-qa@example.invalid'); raise exception 'Customer permitted'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.admin_account_actions; raise exception 'Audit exposed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"63000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2","session_id":"64000000-0000-4000-8000-000000000002"}',true);
set local role authenticated;
do $$ begin
 if not public.support_is_staff() then raise exception 'Invalid operator fixture'; end if;
 begin perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','recovery','account-qa@example.invalid'); raise exception 'Operator permitted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal1','session_id','64000000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$ begin
 begin perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','profile','account-qa@example.invalid'); raise exception 'AAL1 permitted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal2','session_id','64000000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$ begin
 begin perform public.admin_prepare_account_action(auth.uid(),'profile','ignored'); raise exception 'Owner editable'; exception when insufficient_privilege then null; end;
 begin perform public.admin_prepare_account_action(auth.uid(),'recovery','ignored'); raise exception 'Owner recovery permitted'; exception when insufficient_privilege then null; end;
 begin perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','profile','stale@example.invalid'); raise exception 'Stale email permitted'; exception when serialization_failure then null; end;
 perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','profile','account-qa@example.invalid');
 begin
   perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','recovery','account-qa@example.invalid');
   raise exception 'Concurrent operation permitted' using errcode='22023';
 exception when raise_exception then null; end;
end $$;
reset role;
update auth.users set email='new-account-qa@example.invalid',raw_user_meta_data='{"first_name":"After","last_name":"Changed","role":"owner","subscription_lifetime":true}' where id='63000000-0000-4000-8000-000000000001';
do $$ begin
 if not exists(select 1 from public.users where id='63000000-0000-4000-8000-000000000001' and email='new-account-qa@example.invalid' and first_name='After' and last_name='Changed' and not subscription_lifetime) then raise exception 'Mirror or entitlement failed'; end if;
 if exists(select 1 from public.support_staff where id='63000000-0000-4000-8000-000000000001') then raise exception 'Metadata escalated role'; end if;
end $$;
update public.admin_account_actions set status='succeeded' where user_id='63000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','recovery','new-account-qa@example.invalid');
reset role;
update public.admin_account_actions set status='succeeded' where user_id='63000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 begin perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','recovery','new-account-qa@example.invalid'); raise exception 'Cooldown missing' using errcode='22023'; exception when raise_exception then null; end;
end $$;
reset role;
select public.prepare_account_deletion('63000000-0000-4000-8000-000000000001');
set local role authenticated;
do $$ begin
 begin perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000001','profile','new-account-qa@example.invalid'); raise exception 'Deleting identity permitted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
select public.finish_account_deletion('63000000-0000-4000-8000-000000000001');
do $$ begin
 if exists(select 1 from public.admin_account_actions where user_id='63000000-0000-4000-8000-000000000001') then raise exception 'Audit retained after erasure'; end if;
end $$;
delete from auth.sessions where id='64000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 begin perform public.admin_prepare_account_action('63000000-0000-4000-8000-000000000002','profile','operator-qa@example.invalid'); raise exception 'Revoked owner session permitted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
