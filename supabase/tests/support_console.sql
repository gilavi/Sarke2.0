-- Run within a transaction containing the migration. All fixture changes roll back.
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','support-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','support-b@example.invalid'),
 ('10000000-0000-4000-8000-000000000003','support-staff@example.invalid');
insert into public.support_staff(id,role) values('10000000-0000-4000-8000-000000000003','operator');
insert into auth.sessions(id,user_id) values('30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003');
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select public.support_open_thread();
select public.support_send((select id from public.support_threads),'20000000-0000-4000-8000-000000000001','Hello',null);
select public.support_send((select id from public.support_threads),'20000000-0000-4000-8000-000000000001','Hello',null);
do $$ begin
 if (select count(*) from public.support_messages)<>1 then raise exception 'Idempotency failed'; end if;
 begin update public.users set subscription_lifetime=true where id=auth.uid(); raise exception 'Self entitlement granted'; exception when insufficient_privilege then null; end;
 begin insert into public.support_staff(id,role) values(auth.uid(),'owner'); raise exception 'Self escalation succeeded'; exception when insufficient_privilege then null; end;
 begin update public.support_messages set body='edited'; raise exception 'Immutable message changed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 if (select count(*) from public.support_threads)<>0 or (select count(*) from public.support_messages)<>0 then raise exception 'Cross-user read'; end if;
 begin perform public.support_manage_thread('20000000-0000-4000-8000-000000000001','assign'); raise exception 'Customer staff action'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$ begin if public.support_is_staff() or (select count(*) from public.support_messages)<>0 then raise exception 'MFA bypass'; end if; end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"30000000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
do $$ begin if not public.support_is_staff() or (select count(*) from public.support_messages)<>1 then raise exception 'MFA access failed'; end if; end $$;
select public.support_send((select id from public.support_threads),'20000000-0000-4000-8000-000000000002','Reply',null);
select public.support_manage_thread((select id from public.support_threads),'assign');
select public.support_mark_read((select id from public.support_threads),999999);
select public.support_prepare_file((select id from public.support_threads),'qa.txt','text/plain',5);
do $$ begin
 begin perform public.support_prepare_file((select id from public.support_threads),'bad.html','text/html',10); raise exception 'HTML accepted'; exception when raise_exception then if sqlerrm='HTML accepted' then raise; end if; end;
end $$;
reset role;
insert into storage.objects(bucket_id,name,owner_id,metadata)
select 'support-files',thread_id::text||'/'||id::text,uploaded_by::text,'{"mimetype":"text/plain","size":5}'::jsonb from public.support_files;
set local role authenticated;
select public.support_send((select id from public.support_threads),'20000000-0000-4000-8000-000000000003','', (select id from public.support_files));
reset role;
update public.support_staff set active=false where role='operator';
set local role authenticated;
do $$ begin if (select count(*) from public.support_messages)<>0 then raise exception 'Revoked staff retained access'; end if; end $$;
reset role;
update public.support_staff set active=true where role='operator';
select public.prepare_account_deletion('10000000-0000-4000-8000-000000000001');
do $$ begin
 if not exists(select 1 from public.account_deletion_files where user_id='10000000-0000-4000-8000-000000000001' and bucket_id='support-files') then raise exception 'Staff attachment omitted from erasure'; end if;
 begin perform public.finish_account_deletion('10000000-0000-4000-8000-000000000001'); raise exception 'Premature deletion'; exception when raise_exception then if sqlerrm='Premature deletion' then raise; end if; end;
end $$;
set local role authenticated;
do $$ begin if (select count(*) from public.support_messages)<>0 then raise exception 'Deleting account still readable'; end if; end $$;
reset role;
-- Synthetic Storage metadata only, inside a rolled-back transaction.
set local storage.allow_delete_query='true';
delete from storage.objects where bucket_id='support-files' and owner_id='10000000-0000-4000-8000-000000000003';
select public.finish_account_deletion('10000000-0000-4000-8000-000000000001');
do $$ begin if exists(select 1 from public.support_threads) or exists(select 1 from public.support_messages) or exists(select 1 from public.support_files) then raise exception 'Chat erasure incomplete'; end if; end $$;
