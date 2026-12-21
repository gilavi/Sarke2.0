-- Transaction-only fixtures: always roll back.
insert into auth.users(id,email,created_at) values
 ('91000000-0000-4000-8000-000000000001','directory-filter-1@example.invalid','2001-01-01 19:59:59Z'),
 ('91000000-0000-4000-8000-000000000002','directory-filter-2@example.invalid','2001-01-01 20:00:00Z'),
 ('91000000-0000-4000-8000-000000000003','directory-filter-3@example.invalid','2001-01-02 19:59:59Z'),
 ('91000000-0000-4000-8000-000000000004','directory-filter-4@example.invalid','2001-01-02 20:00:00Z'),
 ('91000000-0000-4000-8000-000000000005','directory-operator@example.invalid',now());
update public.users set first_name=case id
 when '91000000-0000-4000-8000-000000000001' then 'ბექა'
 when '91000000-0000-4000-8000-000000000002' then 'გიორგი'
 when '91000000-0000-4000-8000-000000000003' then 'დავით'
 else 'ანა' end where id in ('91000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000004');
update public.users set subscription_status='active',subscription_expires_at=now()+interval '3 days' where id='91000000-0000-4000-8000-000000000001';
update public.users set subscription_status='active',subscription_expires_at=now()+interval '20 days' where id='91000000-0000-4000-8000-000000000002';
update public.users set subscription_status='expired',subscription_expires_at=now()-interval '1 day' where id='91000000-0000-4000-8000-000000000003';
update public.users set subscription_lifetime=true where id='91000000-0000-4000-8000-000000000004';
insert into public.support_staff(id,role) values('91000000-0000-4000-8000-000000000005','operator');
insert into auth.sessions(id,user_id) values('92000000-0000-4000-8000-000000000005','91000000-0000-4000-8000-000000000005');
insert into auth.sessions(id,user_id) select '92000000-0000-4000-8000-000000000001',id from public.support_staff where role='owner';
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal2','session_id','92000000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$ declare d jsonb; begin
 d:=public.admin_users_filtered('directory-filter-','all','2001-01-02','2001-01-02');
 if (d->>'total')::int<>2 or d->'items'->0->>'id'<>'91000000-0000-4000-8000-000000000003' then raise exception 'Tbilisi bounds or newest sort failed'; end if;
 d:=public.admin_users_filtered('directory-filter-','all',null,null,'oldest',0,2);
 if (d->>'total')::int<>4 or jsonb_array_length(d->'items')<>2 or d->'items'->0->>'id'<>'91000000-0000-4000-8000-000000000001' then raise exception 'Oldest/pagination failed'; end if;
 d:=public.admin_users_filtered('directory-filter-','all',null,null,'oldest',2,2);
 if d->'items'->0->>'id'<>'91000000-0000-4000-8000-000000000003' then raise exception 'Second page incorrect'; end if;
 d:=public.admin_users_filtered('directory-filter-','all',null,null,'name');
 if d->'items'->0->>'first_name'<>'ანა' then raise exception 'Georgian name sorting failed'; end if;
 d:=public.admin_users_filtered('directory-filter-','all',null,null,'expiry');
 if d->'items'->0->>'id'<>'91000000-0000-4000-8000-000000000003' or d->'items'->3->>'id'<>'91000000-0000-4000-8000-000000000004' then raise exception 'Expiry/lifetime sorting failed'; end if;
 if (public.admin_users_filtered('directory-filter-','monthly')->>'total')::int<>2 then raise exception 'Monthly filter failed'; end if;
 if (public.admin_users_filtered('directory-filter-','expired')->>'total')::int<>1 then raise exception 'Expired filter failed'; end if;
 if (public.admin_users_filtered('directory-filter-','expiring')->>'total')::int<>1 then raise exception 'Expiring filter failed'; end if;
 if (public.admin_users_filtered('directory-filter-','lifetime')->>'total')::int<>1 then raise exception 'Lifetime filter failed'; end if;
 if (public.admin_users_filtered('directory-filter-','active','2001-01-02','2001-01-02')->>'total')::int<>1 then raise exception 'Combined filters failed'; end if;
 if (public.admin_users_filtered('directory-filter-','inactive')->>'total')::int<>1 then raise exception 'Inactive filter failed'; end if;
 if (public.admin_users_filtered('directory-filter-%')->>'total')::int<>0 then raise exception 'Search wildcard interpreted'; end if;
 begin perform public.admin_users_filtered('', 'all', '2001-02-01','2001-01-01'); raise exception 'Invalid range accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.admin_users_filtered('', 'all', null,null,'invalid'); raise exception 'Invalid sort accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.admin_users_filtered('', 'all', null,null,'newest',0,101); raise exception 'Unbounded result'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
select public.prepare_account_deletion('91000000-0000-4000-8000-000000000001');
do $$ begin if (public.admin_users_filtered('directory-filter-')->>'total')::int<>3 then raise exception 'Deleting account listed'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2","session_id":"92000000-0000-4000-8000-000000000005"}',true);
set local role authenticated;
do $$ begin begin perform public.admin_users_filtered(); raise exception 'Operator allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from public.support_staff where role='owner'),'role','authenticated','aal','aal1','session_id','92000000-0000-4000-8000-000000000001')::text,true);
set local role authenticated;
do $$ begin begin perform public.admin_users_filtered(); raise exception 'MFA bypass'; exception when insufficient_privilege then null; end; end $$;
reset role;
select 'registration dates, filters, sorting, pagination and access checks passed' as result;
