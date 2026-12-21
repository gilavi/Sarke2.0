-- Transaction-only fixtures: run after the migration, then ROLLBACK.
create temporary table admin_baseline as select count(*) total,count(*) filter(where access_active) active from public.admin_directory_rows();
grant select on admin_baseline to authenticated;
insert into auth.users(id,email,created_at) values
 ('61000000-0000-4000-8000-000000000001','one@admin-qa.invalid',now()),
 ('61000000-0000-4000-8000-000000000002','two@admin-qa.invalid',now()),
 ('61000000-0000-4000-8000-000000000003','three@admin-qa.invalid',now()),
 ('61000000-0000-4000-8000-000000000004','four@admin-qa.invalid',now()),
 ('61000000-0000-4000-8000-000000000005','operator@admin-qa.invalid',now());
update public.users set subscription_status='active',subscription_expires_at=now()+interval '20 days' where id='61000000-0000-4000-8000-000000000002';
update public.users set subscription_status='active',subscription_expires_at=now()-interval '1 day' where id='61000000-0000-4000-8000-000000000003';
update public.users set subscription_lifetime=true where id='61000000-0000-4000-8000-000000000004';
insert into public.support_staff(id,role) values('61000000-0000-4000-8000-000000000005','operator');
insert into auth.sessions(id,user_id) values('62000000-0000-4000-8000-000000000005','61000000-0000-4000-8000-000000000005');
insert into auth.sessions(id,user_id) select '62000000-0000-4000-8000-000000000001',id from public.support_staff where role='owner';

-- An authenticated customer cannot read the directory or grant access.
select set_config('request.jwt.claims','{"sub":"61000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 begin perform public.admin_overview(); raise exception 'Customer overview allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_users(); raise exception 'Customer directory allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_grant_lifetime(auth.uid()); raise exception 'Customer grant allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_directory_rows(); raise exception 'Private projection allowed'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.admin_entitlement_grants; raise exception 'Grant table allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- A verified support operator still cannot manage customers.
select set_config('request.jwt.claims','{"sub":"61000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2","session_id":"62000000-0000-4000-8000-000000000005"}',true);
set local role authenticated;
do $$ begin
 if not public.support_is_staff() then raise exception 'Operator fixture invalid'; end if;
 begin perform public.admin_overview(); raise exception 'Operator overview allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_users(); raise exception 'Operator directory allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_grant_lifetime('61000000-0000-4000-8000-000000000001'); raise exception 'Operator grant allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Owner still requires MFA; claims here are synthetic, limited to this transaction.
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal1','session_id','62000000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$ begin
 begin perform public.admin_users(); raise exception 'Owner AAL1 allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_grant_lifetime('61000000-0000-4000-8000-000000000001'); raise exception 'Owner AAL1 grant allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal2','session_id','62000000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$ declare stats jsonb; rows jsonb; begin
 stats:=public.admin_overview();
 if (stats->>'total')::bigint<>(select total+5 from admin_baseline) then raise exception 'Total incorrect'; end if;
 if (stats->>'active')::bigint<>(select active+2 from admin_baseline) then raise exception 'Expiry or active count incorrect'; end if;
 if (stats->>'total')::bigint<>(stats->>'active')::bigint+(stats->>'inactive')::bigint then raise exception 'Partition incorrect'; end if;
 rows:=public.admin_users('ADMIN-QA.INVALID','all',0,2);
 if (rows->>'total')::int<>5 or jsonb_array_length(rows->'items')<>2 then raise exception 'Search or page size incorrect'; end if;
 if jsonb_array_length(public.admin_users('admin-qa.invalid','all',4,2)->'items')<>1 then raise exception 'Last page incorrect'; end if;
 if (public.admin_users('admin-qa.invalid','inactive')->>'total')::int<>3 then raise exception 'Inactive filter incorrect'; end if;
 if (public.admin_users('admin-qa.invalid','lifetime')->>'total')::int<>1 then raise exception 'Lifetime filter incorrect'; end if;
 if (public.admin_users('%admin-qa.invalid')->>'total')::int<>0 then raise exception 'Search wildcard expansion'; end if;
 begin perform public.admin_users('', 'all', -1); raise exception 'Negative offset allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.admin_users('', 'all', 0, 101); raise exception 'Unbounded limit allowed'; exception when invalid_parameter_value then null; end;
 perform public.admin_grant_lifetime('61000000-0000-4000-8000-000000000001');
 if (public.admin_grant_lifetime('61000000-0000-4000-8000-000000000001')->>'already_granted')::boolean is not true then raise exception 'Retry not idempotent'; end if;
 if (public.admin_users('one@admin-qa.invalid')->'items'->0->>'access_active')::boolean is not true then raise exception 'Grant not active'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.admin_entitlement_grants where user_id='61000000-0000-4000-8000-000000000001')<>1 then raise exception 'Duplicate grant provenance'; end if;
 if exists(select 1 from public.support_staff where id='61000000-0000-4000-8000-000000000001') then raise exception 'Grant escalated role'; end if;
 if not exists(select 1 from public.users where id='61000000-0000-4000-8000-000000000001' and subscription_lifetime and subscription_status='active' and subscription_expires_at='9999-12-31T00:00:00Z') then raise exception 'Grant incompatible with mobile'; end if;
end $$;

-- Erasure excludes the account immediately and removes grant provenance completely.
select public.prepare_account_deletion('61000000-0000-4000-8000-000000000001');
set local role authenticated;
do $$ begin
 if (public.admin_users('one@admin-qa.invalid')->>'total')::int<>0 then raise exception 'Deleting account listed'; end if;
 begin perform public.admin_grant_lifetime('61000000-0000-4000-8000-000000000001'); raise exception 'Deleting account granted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
select public.finish_account_deletion('61000000-0000-4000-8000-000000000001');
do $$ begin if exists(select 1 from public.admin_entitlement_grants where user_id='61000000-0000-4000-8000-000000000001') then raise exception 'Erased provenance retained'; end if; end $$;
delete from auth.sessions where id='62000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 begin perform public.admin_overview(); raise exception 'Revoked session allowed'; exception when insufficient_privilege then null; end;
 begin perform public.admin_grant_lifetime('61000000-0000-4000-8000-000000000002'); raise exception 'Revoked session grant allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
