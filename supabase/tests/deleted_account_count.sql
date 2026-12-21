-- Transaction-only fixtures. Never commit these accounts or their counter increments.
create temporary table deletion_count_baseline as select deleted_accounts from public.account_deletion_totals;
insert into auth.users(id,email,is_anonymous,raw_app_meta_data,raw_user_meta_data) values
 ('66000000-0000-4000-8000-000000000001','count-one@example.invalid',false,'{}','{}'),
 ('66000000-0000-4000-8000-000000000002','count-two@example.invalid',false,'{}','{}'),
 ('66000000-0000-4000-8000-000000000003','count-anon@example.invalid',true,'{}','{}'),
 ('66000000-0000-4000-8000-000000000004','count-test@example.invalid',false,'{"internal_test_account":true}','{}'),
 ('66000000-0000-4000-8000-000000000005','count-customer-flag@example.invalid',false,'{}','{"internal_test_account":true}');

do $$ declare before_count bigint; begin
 select deleted_accounts into before_count from deletion_count_baseline;
 begin
   perform public.finish_account_deletion('66000000-0000-4000-8000-000000000001');
   raise exception 'Unprepared erasure unexpectedly succeeded' using errcode='22023';
 exception when raise_exception then
   if sqlerrm <> 'Deletion not prepared' then raise; end if;
 end;
 perform public.prepare_account_deletion('66000000-0000-4000-8000-000000000001');
 if (select deleted_accounts from public.account_deletion_totals)<>before_count then raise exception 'Preparation counted'; end if;
 -- A late failure after hard-delete rolls back both identity deletion and increment.
 begin
   perform public.finish_account_deletion('66000000-0000-4000-8000-000000000001');
   raise exception 'Simulated rollback' using errcode='ZX001';
 exception when sqlstate 'ZX001' then null; end;
 if (select deleted_accounts from public.account_deletion_totals)<>before_count then raise exception 'Rolled-back deletion counted'; end if;
 perform public.finish_account_deletion('66000000-0000-4000-8000-000000000001');
 perform public.finish_account_deletion('66000000-0000-4000-8000-000000000001');
 if (select deleted_accounts from public.account_deletion_totals)<>before_count+1 then raise exception 'Deletion missing or retry counted twice'; end if;
 if exists(select 1 from public.users where id='66000000-0000-4000-8000-000000000001') or exists(select 1 from public.account_deletions where user_id='66000000-0000-4000-8000-000000000001') then raise exception 'Deleted identity retained'; end if;
end $$;

-- Direct administrative hard-delete also counts registered accounts. Anonymous
-- and trusted test identities do not; customer-editable metadata cannot opt out.
delete from auth.users where id in ('66000000-0000-4000-8000-000000000002','66000000-0000-4000-8000-000000000003','66000000-0000-4000-8000-000000000004','66000000-0000-4000-8000-000000000005');
do $$ begin
 if (select deleted_accounts from public.account_deletion_totals)<>(select deleted_accounts+3 from deletion_count_baseline) then raise exception 'Counter filtering or batch update incorrect'; end if;
 if (select count(*) from information_schema.columns where table_schema='public' and table_name='account_deletion_totals')<>3 then raise exception 'Unexpected retained columns'; end if;
 if has_table_privilege('authenticated','public.account_deletion_totals','SELECT') or has_table_privilege('authenticated','public.account_deletion_totals','UPDATE') or has_table_privilege('service_role','public.account_deletion_totals','UPDATE') then raise exception 'Counter exposed to clients'; end if;
end $$;

select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 begin perform public.admin_overview(); raise exception 'Unverified counter access'; exception when insufficient_privilege then null; end;
 begin perform public.count_deleted_account(); raise exception 'Manual trigger execution allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into auth.sessions(id,user_id) select '67000000-0000-4000-8000-000000000001',id from public.support_staff where role='owner';
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal2','session_id','67000000-0000-4000-8000-000000000001')::text,true);
grant select on deletion_count_baseline to authenticated;
set local role authenticated;
do $$ declare stats jsonb; begin
 stats:=public.admin_overview();
 if (stats->>'deleted_accounts')::bigint<>(select deleted_accounts+3 from deletion_count_baseline) then raise exception 'Owner aggregate incorrect'; end if;
 if nullif(stats->>'deletion_tracking_started_at','') is null then raise exception 'Missing tracking boundary'; end if;
 if (stats->>'total')::bigint<>(stats->>'active')::bigint+(stats->>'inactive')::bigint then raise exception 'Existing user partition changed'; end if;
end $$;
reset role;
